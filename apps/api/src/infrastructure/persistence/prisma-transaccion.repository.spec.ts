import type { Mock } from 'vitest';
import { PrismaTransaccionRepository } from './prisma-transaccion.repository';
import { PrismaClient } from '@prisma/client';
import { ICryptoService } from '../../application/ports/crypto-service.port';

/**
 * Unit test for PrismaTransaccionRepository.
 *
 * Verifies that the read is scoped by ingesta AND by owner (RNF-SEC-006):
 * the tenant filter lives in the WHERE clause, never in the caller.
 */
describe('PrismaTransaccionRepository', () => {
  it('calls findMany with where: { ingestaId, account: { userId } }', async () => {
    const prisma = {
      transaccion: { findMany: vi.fn().mockResolvedValue([]) },
    } as unknown as PrismaClient;
    const crypto: ICryptoService = {
      encrypt: (v: string) => v,
      decrypt: (v: string) => v,
    };
    const repo = new PrismaTransaccionRepository(prisma, crypto);

    const result = await repo.findByIngesta('ingesta-abc', 'user-1');

    expect(result).toEqual([]);
    expect(prisma.transaccion.findMany as Mock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { ingestaId: 'ingesta-abc', account: { userId: 'user-1' } },
      }),
    );
  });
});
