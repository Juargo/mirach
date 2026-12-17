import { spawn } from 'node:child_process';
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Client } from 'pg';
import {
  alInterrumpir,
  leerConexion,
  sha256,
  terminar,
  tomarHuellas,
  type Manifiesto,
} from './respaldo-comun';

/**
 * respaldo:crear (#153) — encrypted backup of the `public` schema.
 *
 * Read only on the source. The fingerprints and the dump read the same
 * snapshot, so they match even if someone writes meanwhile. The dump goes
 * straight from `pg_dump` to `age`: it never touches the disk in clear.
 *
 * Variables: DIRECT_URL, RESPALDO_AGE_RECIPIENT (`age1...`, public) and
 * optionally RESPALDO_DIR (default `~/mirach-respaldos`).
 */
async function main(): Promise<void> {
  const conexion = leerConexion(process.env.DIRECT_URL);
  const destinatario = process.env.RESPALDO_AGE_RECIPIENT ?? '';
  if (!destinatario.startsWith('age1')) {
    throw new Error('Falta RESPALDO_AGE_RECIPIENT (clave pública age1...).');
  }
  process.umask(0o077);
  const carpeta =
    process.env.RESPALDO_DIR ?? join(homedir(), 'mirach-respaldos');
  mkdirSync(carpeta, { recursive: true });

  const creadoEn = new Date().toISOString();
  const base = join(carpeta, `mirach-${creadoEn.replace(/[:.]/g, '-')}`);
  const parcial = `${base}.parcial`;
  alInterrumpir(() => rmSync(parcial, { force: true }));

  console.log(`origen: ${conexion.PGHOST}/${conexion.PGDATABASE}`);
  const cliente = new Client({
    host: conexion.PGHOST,
    port: Number(conexion.PGPORT),
    user: conexion.PGUSER,
    password: conexion.PGPASSWORD,
    database: conexion.PGDATABASE,
    // Same as sslmode=require: encrypted, without checking Supabase's own CA.
    ssl:
      conexion.PGSSLMODE === 'require' ? { rejectUnauthorized: false } : false,
  });
  await cliente.connect();
  try {
    await cliente.query(
      'BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY',
    );
    const { rows } = await cliente.query<{ foto: string }>(
      'SELECT pg_export_snapshot() AS foto',
    );
    const tablas = await tomarHuellas(cliente);

    const volcado = spawn(
      'pg_dump',
      [
        '--format=custom',
        '--schema=public',
        '--no-owner',
        '--no-privileges',
        `--snapshot=${rows[0].foto}`,
      ],
      {
        env: { ...process.env, ...conexion },
        stdio: ['ignore', 'pipe', 'inherit'],
      },
    );
    const cifrado = spawn('age', ['-r', destinatario, '-o', parcial], {
      stdio: ['pipe', 'ignore', 'inherit'],
    });
    await Promise.all([
      terminar(volcado, 'pg_dump'),
      terminar(cifrado, 'age'),
      pipeline(volcado.stdout, cifrado.stdin),
    ]);

    const manifiesto: Manifiesto = {
      creadoEn,
      sha256: await sha256(parcial),
      tablas,
    };
    writeFileSync(`${base}.json`, `${JSON.stringify(manifiesto, null, 2)}\n`);
    renameSync(parcial, `${base}.dump.age`);

    for (const [tabla, { filas }] of Object.entries(tablas)) {
      console.log(`  ${tabla}: ${filas}`);
    }
    console.log(`respaldo: ${base}.dump.age`);
  } finally {
    rmSync(parcial, { force: true });
    await cliente.end();
  }
}

main().catch((error: unknown) => {
  console.error(
    'respaldo:crear falló:',
    error instanceof Error ? error.message : 'error desconocido',
  );
  process.exitCode = 1;
});
