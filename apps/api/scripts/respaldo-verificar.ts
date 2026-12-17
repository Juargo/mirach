import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Client } from 'pg';
import { isValid32ByteBase64Key } from '../src/config/env';
import {
  comparar,
  ejecutar,
  sha256,
  terminar,
  tomarHuellas,
  verificarCifrado,
  type FilasCifradas,
  type Manifiesto,
} from './respaldo-comun';

/**
 * respaldo:verificar <file.dump.age> (#153) — proves that a backup restores.
 *
 * Restores into a PostgreSQL cluster created for this run: it listens only on
 * a socket inside a private temporary folder, and both are deleted at the end,
 * also after a failure or Ctrl+C. It never connects to production.
 *
 * Variables: ENCRYPTION_KEY (take it from the offline copy, not from Render:
 * that is the copy a real recovery would use) and RESPALDO_AGE_IDENTITY (path
 * of the `age` private key).
 */
const USUARIO = 'restauracion';

async function main(): Promise<boolean> {
  const inicio = Date.now();
  const archivo = process.argv[2] ?? '';
  if (!archivo.endsWith('.dump.age')) {
    throw new Error('Uso: pnpm respaldo:verificar <archivo.dump.age>');
  }
  const identidad = process.env.RESPALDO_AGE_IDENTITY;
  if (!identidad) {
    throw new Error('Falta RESPALDO_AGE_IDENTITY (ruta de la clave privada).');
  }
  const clave = process.env.ENCRYPTION_KEY;
  if (!clave || !isValid32ByteBase64Key(clave)) {
    throw new Error('Falta ENCRYPTION_KEY (base64, 32 bytes exactos).');
  }
  const manifiesto = JSON.parse(
    readFileSync(archivo.replace(/\.dump\.age$/, '.json'), 'utf8'),
  ) as Manifiesto;
  if ((await sha256(archivo)) !== manifiesto.sha256) {
    throw new Error('El archivo no coincide con el sha256 de su manifiesto.');
  }

  const carpeta = mkdtempSync(join(tmpdir(), 'mirach-rest-'));
  const datos = join(carpeta, 'datos');
  const limpiar = (): void => {
    spawnSync('pg_ctl', ['-D', datos, '-m', 'immediate', '-w', 'stop'], {
      stdio: 'ignore',
    });
    rmSync(carpeta, { recursive: true, force: true });
  };
  for (const senal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
    process.once(senal, () => {
      limpiar();
      process.exit(1);
    });
  }

  try {
    await ejecutar('initdb', [
      ...['-D', datos, '-U', USUARIO, '--auth=trust'],
      ...['--encoding=UTF8', '--locale=C'],
    ]);
    await ejecutar('pg_ctl', [
      ...['-D', datos, '-w', '-l', join(carpeta, 'log')],
      ...[
        '-o',
        `-c listen_addresses='' -c unix_socket_directories='${carpeta}'`,
      ],
      'start',
    ]);

    const descifrado = spawn('age', ['-d', '-i', identidad, archivo], {
      stdio: ['inherit', 'pipe', 'inherit'],
    });
    const restauracion = spawn(
      'pg_restore',
      [
        ...['--exit-on-error', '--no-owner', '--no-privileges'],
        // The dump creates `public`, which a new cluster already has.
        ...['--clean', '--if-exists'],
        ...['-h', carpeta, '-U', USUARIO, '-d', 'postgres'],
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    );
    await Promise.all([
      terminar(descifrado, 'age'),
      terminar(restauracion, 'pg_restore'),
      pipeline(descifrado.stdout, restauracion.stdin),
    ]);

    const cliente = new Client({
      host: carpeta,
      user: USUARIO,
      database: 'postgres',
    });
    await cliente.connect();
    try {
      const copia = await tomarHuellas(cliente);
      const diferencias = comparar(manifiesto.tablas, copia);
      const cifrado = verificarCifrado(
        await leerFilas(cliente),
        Buffer.from(clave, 'base64'),
      );

      console.log(`respaldo del ${manifiesto.creadoEn}`);
      for (const [tabla, { filas }] of Object.entries(copia)) {
        console.log(`  ${tabla}: ${filas}`);
      }
      console.log(
        diferencias.length === 0
          ? 'contenido: idéntico al origen'
          : `contenido: ${diferencias.length} diferencias\n  ${diferencias.join('\n  ')}`,
      );
      let fallas = 0;
      for (const [columna, r] of Object.entries(cifrado)) {
        fallas += r.fallas;
        console.log(`  ${columna}: ${r.ok} bien, ${r.fallas} con falla`);
      }
      const verificados = Object.values(cifrado).reduce((n, r) => n + r.ok, 0);
      console.log(
        `duración: ${Math.round((Date.now() - inicio) / 1000)} segundos`,
      );
      // An empty database proves nothing about the key.
      const ok = diferencias.length === 0 && fallas === 0 && verificados > 0;
      console.log(ok ? 'RESULTADO: correcto' : 'RESULTADO: con fallas');
      return ok;
    } finally {
      await cliente.end();
    }
  } finally {
    limpiar();
  }
}

async function leerFilas(cliente: Client): Promise<FilasCifradas> {
  const usuarios = await cliente.query<FilasCifradas['usuarios'][number]>(
    'SELECT "email", "emailBlindIndex", "appleRefreshToken" FROM "User"',
  );
  const cuentas = await cliente.query<FilasCifradas['cuentas'][number]>(
    'SELECT "numeroCuenta", "numeroCuentaBlindIndex" FROM "Account"',
  );
  const transacciones = await cliente.query<
    FilasCifradas['transacciones'][number]
  >('SELECT "descripcion" FROM "Transaccion"');
  return {
    usuarios: usuarios.rows,
    cuentas: cuentas.rows,
    transacciones: transacciones.rows,
  };
}

main()
  .then((ok) => {
    if (!ok) process.exitCode = 1;
  })
  .catch((error: unknown) => {
    console.error(
      'respaldo:verificar falló:',
      error instanceof Error ? error.message : 'error desconocido',
    );
    process.exitCode = 1;
  });
