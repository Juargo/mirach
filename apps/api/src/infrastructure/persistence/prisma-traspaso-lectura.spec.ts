import { describe, it, expect, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { PrismaResumenMesRepository } from './prisma-resumen-mes.repository';
import { PrismaResumenAnualRepository } from './prisma-resumen-anual.repository';
import { PrismaDetalleBucketRepository } from './prisma-detalle-bucket.repository';
import { PrismaMovimientosMesRepository } from './prisma-movimientos-mes.repository';
import { PrismaLecturaMesRepository } from './prisma-lectura-mes.repository';
import { PeriodoMes } from '../../domain/value-objects/periodo-mes';
import { PeriodoAnio } from '../../domain/value-objects/periodo-anio';
import { DiaCorte } from '../../domain/value-objects/mes-financiero';
import { Bucket } from '../../domain/value-objects/bucket';

/**
 * Rule 4: both rows of a confirmed transfer count in no total, and the lists
 * expose `traspaso`. The queries are checked against a fake Prisma client:
 * the real database is covered by `test/traspaso.int-spec.ts`.
 */
const SIN_TRASPASO = { traspasoComoCargo: null, traspasoComoAbono: null };
const crypto = { encrypt: (x: string) => x, decrypt: (x: string) => x };
const periodo = PeriodoMes.crear('2026-07').getValue();

function filaBase(over: Record<string, unknown> = {}) {
  return {
    id: 'tx-1',
    fecha: new Date('2026-07-03T00:00:00.000Z'),
    descripcion: 'x',
    cargo: 1000n,
    abono: 0n,
    bucketId: null,
    ignorado: false,
    sobregiro: false,
    categoria: { id: 'c', nombre: 'Cat', icono: null },
    account: { banco: 'BCI', tipoCuenta: 'CC', numeroCuenta: '1' },
    traspasoComoCargo: null,
    traspasoComoAbono: null,
    ...over,
  };
}

describe('totals leave out own transfers (rule 4)', () => {
  it('monthly summary: both aggregations filter out rows in a transfer', async () => {
    const groupBy = vi.fn().mockResolvedValue([]);
    const prisma = {
      transaccion: { groupBy },
      $transaction: (qs: Promise<unknown>[]) => Promise.all(qs),
    } as unknown as PrismaClient;

    await new PrismaResumenMesRepository(prisma).sumarPorBucket('u', periodo);

    expect(groupBy).toHaveBeenCalledTimes(2);
    for (const [args] of groupBy.mock.calls) {
      expect(args.where).toMatchObject(SIN_TRASPASO);
    }
  });

  it('annual summary filters out rows in a transfer', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const prisma = { transaccion: { findMany } } as unknown as PrismaClient;

    await new PrismaResumenAnualRepository(prisma).sumarPorBucketAnual(
      'u',
      PeriodoAnio.crear(2026).getValue(),
      DiaCorte.CALENDARIO,
    );

    expect(findMany.mock.calls[0][0].where).toMatchObject(SIN_TRASPASO);
  });
});

describe('month reading leaves out own transfers (rule 4)', () => {
  it('the Desconocido count and its Gustos total skip rows in a transfer', async () => {
    const groupBy = vi.fn().mockResolvedValue([]);
    const aggregate = vi.fn().mockResolvedValue({ _max: { fecha: null } });
    const prisma = {
      transaccion: { groupBy, aggregate },
      $transaction: (qs: Promise<unknown>[]) => Promise.all(qs),
    } as unknown as PrismaClient;

    await new PrismaLecturaMesRepository(prisma).leer('u', periodo);

    expect(groupBy.mock.calls[0][0].where).toMatchObject(SIN_TRASPASO);
  });
});

describe('lists expose traspaso (rule 4)', () => {
  it('bucket detail: true when the row is the charge or the credit of a transfer', async () => {
    const findMany = vi
      .fn()
      .mockResolvedValue([
        filaBase({ id: 'a', traspasoComoCargo: { id: 't1' } }),
        filaBase({ id: 'b', traspasoComoAbono: { id: 't1' } }),
        filaBase({ id: 'c' }),
      ]);
    const prisma = { transaccion: { findMany } } as unknown as PrismaClient;

    const rows = await new PrismaDetalleBucketRepository(
      prisma,
      crypto,
    ).findByPeriodoYBucket('u', periodo, Bucket.Deseos);

    expect(rows.map((r) => [r.id, r.traspaso])).toEqual([
      ['a', true],
      ['b', true],
      ['c', false],
    ]);
    expect(findMany.mock.calls[0][0].where.account).toEqual({ userId: 'u' });
  });

  it('month list: true when the row is the charge or the credit of a transfer', async () => {
    const findMany = vi
      .fn()
      .mockResolvedValue([
        filaBase({ id: 'a', traspasoComoCargo: { id: 't1' } }),
        filaBase({ id: 'b', traspasoComoAbono: { id: 't1' } }),
        filaBase({ id: 'c' }),
      ]);
    const prisma = { transaccion: { findMany } } as unknown as PrismaClient;

    const rows = await new PrismaMovimientosMesRepository(
      prisma,
      crypto,
    ).findByPeriodo('u', periodo);

    expect(rows.map((r) => [r.id, r.traspaso])).toEqual([
      ['a', true],
      ['b', true],
      ['c', false],
    ]);
  });
});
