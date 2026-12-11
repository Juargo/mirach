import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { assertDestructiveDbAllowed } from '../src/infrastructure/persistence/db-safety';
import { AesGcmCryptoService } from '../src/infrastructure/persistence/aes-gcm-crypto.service';
import { isValid32ByteBase64Key } from '../src/config/env';
import { Transaccion } from '../src/domain/value-objects/transaccion';
import type { ICryptoService } from '../src/application/ports/crypto-service.port';
import {
  logBackfillFailure,
  parseBatchSizeArg,
} from './backfill-descripcion-encryption';

/**
 * backfill-sobregiro.ts (rule 15, CLA-04).
 *
 * One-off, supervised and idempotent backfill: marks `Transaccion.sobregiro`
 * on the rows stored BEFORE the column existed. New imports are marked when
 * they are persisted (`aPersistencia`); this script covers the history.
 *
 * Only imported credits not yet marked are read (`ingestaId` not null,
 * `cargo = 0`, `abono > 0`, `sobregiro = false`), so the SQL filter does the
 * heavy lifting and only those descriptions are decrypted. The decision is
 * `Transaccion.esSobregiro`, the same rule the import uses. A second run finds
 * nothing left to mark.
 *
 * Run it after the deploy, first with `--dry-run`:
 *   pnpm exec tsx prisma/backfill-sobregiro.ts --dry-run
 * Add `--listar` to also print the date and amount of each row it marks (or
 * would mark), so a person can check them against the statement before the
 * real run. Never logs a description or the key.
 */

export interface SobregiroBackfillClient {
  transaccion: {
    findMany(args: {
      where: {
        id?: { gt: string };
        ingestaId: { not: null };
        cargo: bigint;
        abono: { gt: bigint };
        sobregiro: false;
      };
      orderBy: { id: 'asc' };
      take: number;
      select: {
        id: true;
        fecha: true;
        descripcion: true;
        cargo: true;
        abono: true;
      };
    }): Promise<
      Array<{
        id: string;
        fecha: Date;
        descripcion: string;
        cargo: bigint;
        abono: bigint;
      }>
    >;
    updateMany(args: {
      where: { id: { in: string[] } };
      data: { sobregiro: true };
    }): Promise<{ count: number }>;
  };
}

export interface SobregiroBackfillSummary {
  /** Imported credits not yet marked that were read and decrypted. */
  readonly totalRevisadas: number;
  /** Rows marked (or, with `--dry-run`, that would be marked). */
  readonly totalMarcadas: number;
  /** Only with `listar`: date (`YYYY-MM-DD`) and amount of each marked row. */
  readonly detalle?: ReadonlyArray<{ fecha: string; abono: bigint }>;
}

const DEFAULT_BATCH_SIZE = 500;

export async function runBackfillSobregiro(
  prisma: SobregiroBackfillClient,
  crypto: ICryptoService,
  options: { dryRun: boolean; batchSize?: number; listar?: boolean } = {
    dryRun: false,
  },
): Promise<SobregiroBackfillSummary> {
  const batchSize = options.batchSize ?? DEFAULT_BATCH_SIZE;
  let cursor: string | undefined;
  let totalRevisadas = 0;
  let totalMarcadas = 0;
  const detalle: Array<{ fecha: string; abono: bigint }> = [];

  for (;;) {
    const rows = await prisma.transaccion.findMany({
      where: {
        ...(cursor ? { id: { gt: cursor } } : {}),
        ingestaId: { not: null },
        cargo: 0n,
        abono: { gt: 0n },
        sobregiro: false,
      },
      orderBy: { id: 'asc' },
      take: batchSize,
      select: {
        id: true,
        fecha: true,
        descripcion: true,
        cargo: true,
        abono: true,
      },
    });
    if (rows.length === 0) break;

    totalRevisadas += rows.length;
    const marcadas = rows.filter((row) =>
      Transaccion.esSobregiro(
        crypto.decrypt(row.descripcion),
        row.cargo,
        row.abono,
      ),
    );
    const ids = marcadas.map((row) => row.id);
    totalMarcadas += ids.length;
    if (options.listar) {
      detalle.push(
        ...marcadas.map((row) => ({
          fecha: row.fecha.toISOString().slice(0, 10),
          abono: row.abono,
        })),
      );
    }

    if (!options.dryRun && ids.length > 0) {
      await prisma.transaccion.updateMany({
        where: { id: { in: ids } },
        data: { sobregiro: true },
      });
    }

    cursor = rows[rows.length - 1].id;
    if (rows.length < batchSize) break;
  }

  return options.listar
    ? { totalRevisadas, totalMarcadas, detalle }
    : { totalRevisadas, totalMarcadas };
}

/**
 * Real script wiring: the safety gate runs BEFORE any Prisma connection.
 * Production needs `CONFIRM_PROD_BACKFILL=regla-15-sobregiro`, its own value,
 * so confirming another backfill never enables this one.
 */
export async function main(
  argv: string[] = process.argv.slice(2),
): Promise<void> {
  const dryRun = argv.includes('--dry-run');
  const listar = argv.includes('--listar');
  const batchSize = parseBatchSizeArg(argv);

  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      'backfill-sobregiro requiere DATABASE_URL o DIRECT_URL en el entorno.',
    );
  }

  assertDestructiveDbAllowed({
    connectionString,
    allowProductionAck: {
      envVar: 'CONFIRM_PROD_BACKFILL',
      expected: 'regla-15-sobregiro',
      operation: 'rule 15 Transaccion.sobregiro backfill',
    },
  });

  const rawKey = process.env.ENCRYPTION_KEY;
  if (!rawKey || !isValid32ByteBase64Key(rawKey)) {
    throw new Error(
      'backfill-sobregiro requiere ENCRYPTION_KEY (base64, 32 bytes exactos) en el entorno.',
    );
  }
  const crypto = new AesGcmCryptoService(Buffer.from(rawKey, 'base64'));

  const prisma = new PrismaClient({ adapter: new PrismaPg(connectionString) });
  try {
    const resumen = await runBackfillSobregiro(prisma, crypto, {
      dryRun,
      listar,
      ...(batchSize !== undefined ? { batchSize } : {}),
    });
    console.log(
      `Backfill de sobregiros (regla 15)${dryRun ? ' (--dry-run, nada se escribió)' : ''}:`,
    );
    console.log(`  Abonos importados revisados: ${resumen.totalRevisadas}`);
    console.log(`  Sobregiros marcados: ${resumen.totalMarcadas}`);
    for (const fila of resumen.detalle ?? []) {
      console.log(`    ${fila.fecha}  $${fila.abono.toLocaleString('es-CL')}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

// Runs only as a script (tsx), not when imported by tests.
if (require.main === module) {
  main()
    .then(() => {
      console.log('Backfill completado.');
    })
    .catch((error) => {
      logBackfillFailure(error);
      process.exitCode = 1;
    });
}
