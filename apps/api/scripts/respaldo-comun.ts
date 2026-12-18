import { spawn, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import type { Client } from 'pg';
import { deriveBlindIndexKey } from '../src/composition/derive-blind-index-key';
import { Email } from '../src/domain/value-objects/email';
import { AesGcmCryptoService } from '../src/infrastructure/persistence/aes-gcm-crypto.service';
import { HmacBlindIndexService } from '../src/infrastructure/persistence/hmac-blind-index.service';
import { normalizeNumeroCuenta } from '../src/infrastructure/persistence/normalize-numero-cuenta';

/**
 * Shared pieces of `respaldo:crear` and `respaldo:verificar` (#153, ADR-002 §5).
 * Runbook: docs/respaldo-runbook.md.
 *
 * Neither script loads `.env`: a forgotten variable must stop the run, not
 * back up the local database in silence. Nothing here prints a value read from
 * the database, a key or a connection string.
 */

export type VariablesPg = Record<
  'PGHOST' | 'PGPORT' | 'PGUSER' | 'PGPASSWORD' | 'PGDATABASE' | 'PGSSLMODE',
  string
>;

const LOCALES = new Set(['localhost', '127.0.0.1', '[::1]']);
const PUERTO_POOLER_TRANSACCION = '6543';

/**
 * Splits the URL into PG* variables, so the password never shows up in the
 * argument list of `pg_dump`.
 */
export function leerConexion(url: string | undefined): VariablesPg {
  let partes: URL;
  try {
    partes = new URL(url ?? '');
  } catch {
    throw new Error('Falta DIRECT_URL o no es una URL válida.');
  }
  if (!/^postgres(ql)?:$/.test(partes.protocol)) {
    throw new Error('DIRECT_URL debe empezar con postgresql://.');
  }
  if (partes.port === PUERTO_POOLER_TRANSACCION) {
    throw new Error(
      'DIRECT_URL apunta al pooler de transacciones (puerto 6543), que no mantiene la foto de la base. Usar la conexión directa o el pooler de sesión (5432).',
    );
  }
  return {
    PGHOST: partes.hostname,
    PGPORT: partes.port || '5432',
    PGUSER: decodeURIComponent(partes.username),
    PGPASSWORD: decodeURIComponent(partes.password),
    PGDATABASE: decodeURIComponent(partes.pathname.slice(1)) || 'postgres',
    PGSSLMODE: LOCALES.has(partes.hostname) ? 'prefer' : 'require',
  };
}

/** Row count and content fingerprint of each table. Holds no user data. */
export type Huellas = Record<string, { filas: number; md5: string }>;

export interface Manifiesto {
  readonly creadoEn: string;
  readonly sha256: string;
  readonly tablas: Huellas;
}

/** Fingerprints every table of `public`. Order of rows does not matter. */
export async function tomarHuellas(cliente: Client): Promise<Huellas> {
  // row_security=off makes a role that RLS would filter fail instead of
  // silently counting fewer rows. The others fix how values turn into text.
  await cliente.query(
    "SET row_security = off; SET timezone = 'UTC'; SET datestyle = 'ISO, YMD'",
  );
  const { rows } = await cliente.query<{ tabla: string; ref: string }>(
    `SELECT tablename AS tabla, format('%I.%I', schemaname, tablename) AS ref
       FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`,
  );
  const huellas: Huellas = {};
  for (const { tabla, ref } of rows) {
    const r = await cliente.query<{ filas: number; md5: string }>(
      `SELECT count(*)::int AS filas,
              md5(coalesce(string_agg(h, '' ORDER BY h COLLATE "C"), '')) AS md5
         FROM (SELECT md5(t::text) AS h FROM ${ref} t) s`,
    );
    huellas[tabla] = r.rows[0];
  }
  return huellas;
}

/** One line per difference; empty when the copy equals the source. */
export function comparar(origen: Huellas, copia: Huellas): string[] {
  const diferencias: string[] = [];
  for (const [tabla, esperado] of Object.entries(origen)) {
    const real = copia[tabla];
    if (real === undefined) {
      diferencias.push(`${tabla}: falta en la copia`);
    } else if (real.filas !== esperado.filas) {
      diferencias.push(
        `${tabla}: ${esperado.filas} filas en el origen, ${real.filas} en la copia`,
      );
    } else if (real.md5 !== esperado.md5) {
      diferencias.push(`${tabla}: mismo número de filas, contenido distinto`);
    }
  }
  for (const tabla of Object.keys(copia)) {
    if (origen[tabla] === undefined) {
      diferencias.push(`${tabla}: no estaba en el origen`);
    }
  }
  return diferencias;
}

export interface FilasCifradas {
  usuarios: {
    email: string | null;
    emailBlindIndex: string | null;
    appleRefreshToken: string | null;
  }[];
  cuentas: { numeroCuenta: string; numeroCuentaBlindIndex: string | null }[];
  transacciones: { descripcion: string }[];
}

export type ResultadoCifrado = Record<string, { ok: number; fallas: number }>;

/**
 * Decrypts every encrypted column and recomputes the blind indexes with the
 * same services as the API. Counts only: a decrypted value never leaves here.
 */
export function verificarCifrado(
  filas: FilasCifradas,
  clave: Buffer,
): ResultadoCifrado {
  const crypto = new AesGcmCryptoService(clave);
  const indice = new HmacBlindIndexService(deriveBlindIndexKey(clave));
  const resultado: ResultadoCifrado = {};

  const anotar = (columna: string, prueba: () => boolean): void => {
    const cuenta = (resultado[columna] ??= { ok: 0, fallas: 0 });
    let ok = false;
    try {
      ok = prueba();
    } catch {
      // The error is dropped on purpose: only the count is reported.
    }
    if (ok) cuenta.ok++;
    else cuenta.fallas++;
  };
  const descifra = (columna: string, valor: string | null): void => {
    if (valor === null) return;
    anotar(columna, () => {
      crypto.decrypt(valor);
      return true;
    });
  };

  for (const u of filas.usuarios) {
    descifra('User.email', u.email);
    const { email, emailBlindIndex } = u;
    if (email !== null || emailBlindIndex !== null) {
      anotar('User.emailBlindIndex', () => {
        const vo = Email.crear(crypto.decrypt(email ?? ''));
        return (
          vo.isOk() && indice.compute(vo.getValue().valor) === emailBlindIndex
        );
      });
    }
    descifra('User.appleRefreshToken', u.appleRefreshToken);
  }
  for (const c of filas.cuentas) {
    descifra('Account.numeroCuenta', c.numeroCuenta);
    anotar(
      'Account.numeroCuentaBlindIndex',
      () =>
        indice.compute(
          normalizeNumeroCuenta(crypto.decrypt(c.numeroCuenta)),
        ) === c.numeroCuentaBlindIndex,
    );
  }
  for (const t of filas.transacciones) {
    descifra('Transaccion.descripcion', t.descripcion);
  }
  return resultado;
}

/** Children still running, by name. */
const vivos = new Map<ChildProcess, string>();

/**
 * On a signal: stops the children, waits until they are gone and only then
 * cleans up. Cleaning while they run would let them write the files again.
 */
export function alInterrumpir(limpiar: () => void): void {
  let interrumpido = false;
  const manejar = async (): Promise<void> => {
    if (interrumpido) return;
    interrumpido = true;
    while (vivos.size > 0) {
      for (const [proceso, nombre] of vivos) {
        // `pg_ctl` is left to finish: killing it could orphan the server.
        if (nombre !== 'pg_ctl') proceso.kill('SIGKILL');
      }
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    limpiar();
    console.error('Interrumpido: se borró lo que estaba a medias.');
    process.exit(1);
  };
  for (const senal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
    process.on(senal, () => void manejar());
  }
}

/** Rejects unless the process ends with code 0. */
export function terminar(proceso: ChildProcess, nombre: string): Promise<void> {
  vivos.set(proceso, nombre);
  proceso.once('error', () => vivos.delete(proceso));
  proceso.once('close', () => vivos.delete(proceso));
  return new Promise((resolve, reject) => {
    proceso.once('error', (error) =>
      reject(new Error(`No se pudo ejecutar ${nombre}: ${error.message}`)),
    );
    proceso.once('close', (codigo) =>
      codigo === 0
        ? resolve()
        : reject(new Error(`${nombre} terminó con código ${codigo}.`)),
    );
  });
}

/** Runs a command to the end; its stderr goes to the terminal. */
export function ejecutar(
  comando: string,
  args: readonly string[],
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  return terminar(
    spawn(comando, args, { env, stdio: ['ignore', 'ignore', 'inherit'] }),
    comando,
  );
}

export async function sha256(ruta: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const trozo of createReadStream(ruta)) {
    hash.update(trozo as Buffer);
  }
  return hash.digest('hex');
}
