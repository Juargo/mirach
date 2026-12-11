import {
  runBackfillSobregiro,
  main,
  type SobregiroBackfillClient,
} from '../../../prisma/backfill-sobregiro';
import { AesGcmCryptoService } from './aes-gcm-crypto.service';
import { buildTestEnv } from '../../../test/support/env.fixture';

/**
 * backfill-sobregiro — unit tests (rule 15, no DB).
 *
 * The fake client keeps rows in memory and applies the same filter the
 * script sends (imported credits not yet marked, by `id` cursor). It uses
 * the REAL AesGcmCryptoService, so descriptions go through an actual
 * encrypt/decrypt round trip.
 */

function makeCrypto(): AesGcmCryptoService {
  const env = buildTestEnv();
  return new AesGcmCryptoService(Buffer.from(env.ENCRYPTION_KEY, 'base64'));
}

interface FakeFila {
  id: string;
  fecha: Date;
  descripcion: string;
  cargo: bigint;
  abono: bigint;
  ingestaId: string | null;
  sobregiro: boolean;
}

function makeFakeClient(filas: FakeFila[]) {
  const updateManyCalls: string[][] = [];
  const client: SobregiroBackfillClient = {
    transaccion: {
      findMany: async ({ where, take }) =>
        filas
          .filter(
            (f) =>
              (where.id === undefined || f.id > where.id.gt) &&
              f.sobregiro === false &&
              f.cargo === 0n &&
              f.abono > 0n &&
              f.ingestaId !== null,
          )
          .sort((a, b) => (a.id < b.id ? -1 : 1))
          .slice(0, take)
          .map(({ id, fecha, descripcion, cargo, abono }) => ({
            id,
            fecha,
            descripcion,
            cargo,
            abono,
          })),
      updateMany: async ({ where }) => {
        updateManyCalls.push([...where.id.in]);
        for (const f of filas) {
          if (where.id.in.includes(f.id)) f.sobregiro = true;
        }
        return { count: where.id.in.length };
      },
    },
  };
  return { client, updateManyCalls };
}

describe('runBackfillSobregiro', () => {
  const crypto = makeCrypto();
  const fila = (
    id: string,
    texto: string,
    cargo: bigint,
    abono: bigint,
    ingestaId: string | null = 'ing-1',
  ): FakeFila => ({
    id,
    fecha: new Date(`2026-03-${id.slice(2).padStart(2, '0')}T00:00:00.000Z`),
    descripcion: crypto.encrypt(texto),
    cargo,
    abono,
    ingestaId,
    sobregiro: false,
  });

  const filasBase = () => [
    fila('t-1', 'Sueldo marzo', 0n, 1_000_000n),
    fila('t-2', 'Traspaso desde Línea de Crédito', 0n, 200_000n),
    fila('t-3', 'COMISION LINEA DE SOBREGIRO', 4_500n, 0n),
    fila('t-4', 'ABONO SOBREGIRO CTA CTE', 0n, 50_000n),
    // A manual movement is never marked, whatever its text (S3).
    fila('t-5', 'sobregiro que anoté a mano', 0n, 10_000n, null),
  ];

  it('marks only the imported overdraft credits', async () => {
    const filas = filasBase();
    const { client } = makeFakeClient(filas);

    const resumen = await runBackfillSobregiro(client, crypto, {
      dryRun: false,
      batchSize: 2,
    });

    expect(filas.filter((f) => f.sobregiro).map((f) => f.id)).toEqual([
      't-2',
      't-4',
    ]);
    expect(resumen).toEqual({ totalRevisadas: 3, totalMarcadas: 2 });
  });

  it('writes nothing with --dry-run but reports what it would mark', async () => {
    const filas = filasBase();
    const { client, updateManyCalls } = makeFakeClient(filas);

    const resumen = await runBackfillSobregiro(client, crypto, {
      dryRun: true,
    });

    expect(updateManyCalls).toEqual([]);
    expect(filas.some((f) => f.sobregiro)).toBe(false);
    expect(resumen).toEqual({ totalRevisadas: 3, totalMarcadas: 2 });
  });

  it('with listar, returns the date and amount of each row it marks, never the description', async () => {
    const filas = filasBase();
    const { client, updateManyCalls } = makeFakeClient(filas);

    const resumen = await runBackfillSobregiro(client, crypto, {
      dryRun: true,
      listar: true,
    });

    expect(updateManyCalls).toEqual([]);
    expect(resumen.detalle).toEqual([
      { fecha: '2026-03-02', abono: 200_000n },
      { fecha: '2026-03-04', abono: 50_000n },
    ]);
    expect(
      JSON.stringify(resumen.detalle, (_k, v: unknown) =>
        typeof v === 'bigint' ? v.toString() : v,
      ),
    ).not.toMatch(/sobregiro|linea|línea/i);
  });

  it('without listar, returns no detail', async () => {
    const { client } = makeFakeClient(filasBase());

    const resumen = await runBackfillSobregiro(client, crypto, {
      dryRun: true,
    });

    expect(resumen.detalle).toBeUndefined();
  });

  it('is idempotent: a second run finds nothing left to mark', async () => {
    const filas = filasBase();
    const { client, updateManyCalls } = makeFakeClient(filas);

    await runBackfillSobregiro(client, crypto, { dryRun: false });
    const segunda = await runBackfillSobregiro(client, crypto, {
      dryRun: false,
    });

    expect(segunda.totalMarcadas).toBe(0);
    expect(updateManyCalls).toHaveLength(1);
  });
});

describe('backfill-sobregiro main', () => {
  const ORIGINAL_ENV = process.env;
  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  it('refuses a production connection string without its own confirmation', async () => {
    process.env = {
      ...ORIGINAL_ENV,
      DATABASE_URL:
        'postgresql://u:p@db.abcdefghijklmnop.supabase.co:5432/postgres',
      DIRECT_URL: undefined,
      ALLOW_DESTRUCTIVE_DB: '1',
      CONFIRM_PROD_BACKFILL: 'adr-013-descripcion-encryption',
    };

    await expect(main(['--dry-run'])).rejects.toThrow();
  });
});
