import { describe, it, expect, vi } from 'vitest';
import { Prisma, type PrismaClient } from '@prisma/client';
import {
  PrismaTraspasoSugeridosReader,
  PrismaTraspasoWriter,
} from './prisma-traspaso.repository';
import { PeriodoMes } from '../../domain/value-objects/periodo-mes';
import { TraspasoYaConfirmadoError } from '../../domain/errors/traspaso-ya-confirmado.error';
import { TraspasoNoEncontradoError } from '../../domain/errors/traspaso-no-encontrado.error';

/**
 * Rule 4 persistence, against a fake Prisma client. The isolation between
 * users and the real constraints are covered by `test/traspaso.int-spec.ts`.
 */
const crypto = {
  encrypt: (x: string) => x,
  decrypt: (x: string) => `dec:${x}`,
};
const periodo = PeriodoMes.crear('2026-07').getValue();

describe('PrismaTraspasoSugeridosReader', () => {
  it('reads only eligible rows of the user, scoped by userId in every WHERE', async () => {
    const findMany = vi
      .fn()
      .mockResolvedValueOnce([
        {
          id: 'c',
          accountId: 'cta-1',
          fecha: new Date('2026-07-31T00:00:00.000Z'),
          descripcion: 'cifrado',
          cargo: 5000n,
          abono: 0n,
          ignorado: false,
          sobregiro: false,
          account: { banco: 'BCI' },
        },
      ])
      .mockResolvedValueOnce([{ id: 'c' }]);
    const findManyDescartados = vi
      .fn()
      .mockResolvedValue([{ cargoId: 'c', abonoId: 'a' }]);
    const prisma = {
      transaccion: { findMany },
      traspasoDescartado: { findMany: findManyDescartados },
    } as unknown as PrismaClient;

    const lectura = await new PrismaTraspasoSugeridosReader(
      prisma,
      crypto,
    ).leer('user-a', periodo);

    expect(lectura.filas).toEqual([
      {
        id: 'c',
        cuentaId: 'cta-1',
        fecha: new Date('2026-07-31T00:00:00.000Z'),
        descripcion: 'dec:cifrado',
        cargo: 5000n,
        abono: 0n,
        ignorado: false,
        sobregiro: false,
        enTraspaso: false,
        origen: 'BCI',
      },
    ]);
    expect([...lectura.idsEnPeriodo]).toEqual(['c']);
    expect(lectura.descartados).toEqual([{ cargoId: 'c', abonoId: 'a' }]);

    for (const [args] of findMany.mock.calls) {
      expect(args.where).toMatchObject({
        account: { userId: 'user-a' },
        ignorado: false,
        sobregiro: false,
        traspasoComoCargo: null,
        traspasoComoAbono: null,
      });
    }
    expect(findManyDescartados.mock.calls[0][0].where).toMatchObject({
      cargo: { account: { userId: 'user-a' } },
    });
    // The wide read reaches 3 days past both ends of the period.
    const rango = findMany.mock.calls[0][0].where.fecha;
    expect(rango.gte.toISOString()).toBe('2026-06-28T00:00:00.000Z');
    expect(rango.lt.toISOString()).toBe('2026-08-04T00:00:00.000Z');
  });
});

describe('PrismaTraspasoWriter', () => {
  it('buscarFilas isolates by userId in the WHERE and derives enTraspaso from the relation', async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        id: 'c',
        accountId: 'cta-1',
        fecha: new Date('2026-07-10T00:00:00.000Z'),
        cargo: 5000n,
        abono: 0n,
        ignorado: false,
        sobregiro: false,
        traspasoComoCargo: { id: 't' },
        traspasoComoAbono: null,
      },
    ]);
    const prisma = { transaccion: { findMany } } as unknown as PrismaClient;

    const filas = await new PrismaTraspasoWriter(prisma).buscarFilas('user-a', [
      'c',
      'a',
    ]);

    expect(findMany.mock.calls[0][0].where).toEqual({
      id: { in: ['c', 'a'] },
      account: { userId: 'user-a' },
    });
    expect(filas[0].enTraspaso).toBe(true);
    expect(filas[0].cuentaId).toBe('cta-1');
  });

  it('crear returns the id, and a unique violation is a TraspasoYaConfirmadoError', async () => {
    const create = vi.fn().mockResolvedValueOnce({ id: 'tr-1' });
    const prisma = { traspaso: { create } } as unknown as PrismaClient;
    const writer = new PrismaTraspasoWriter(prisma);

    expect((await writer.crear('c', 'a')).getValue()).toEqual({ id: 'tr-1' });

    create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    expect((await writer.crear('c', 'a')).getError()).toBeInstanceOf(
      TraspasoYaConfirmadoError,
    );
  });

  it('deshacer deletes by id and userId, and 0 rows is a 404', async () => {
    const deleteMany = vi
      .fn()
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    const prisma = { traspaso: { deleteMany } } as unknown as PrismaClient;
    const writer = new PrismaTraspasoWriter(prisma);

    expect((await writer.deshacer('user-a', 'tr-1')).isOk()).toBe(true);
    expect(deleteMany.mock.calls[0][0].where).toEqual({
      id: 'tr-1',
      cargo: { account: { userId: 'user-a' } },
    });
    expect((await writer.deshacer('user-b', 'tr-1')).getError()).toBeInstanceOf(
      TraspasoNoEncontradoError,
    );
  });

  it('descartar skips a pair that is already stored', async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 0 });
    const prisma = {
      traspasoDescartado: { createMany },
    } as unknown as PrismaClient;

    await new PrismaTraspasoWriter(prisma).descartar('c', 'a');

    expect(createMany).toHaveBeenCalledWith({
      data: [{ cargoId: 'c', abonoId: 'a' }],
      skipDuplicates: true,
    });
  });
});
