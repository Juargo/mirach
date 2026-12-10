import type { PrismaClient } from '@prisma/client';
import { Result } from '../../shared/result';
import { TransaccionNoEncontradaError } from '../../domain/errors/transaccion-no-encontrada.error';
import {
  IMarcarIgnoradoWriter,
  MarcarIgnoradoResult,
} from '../../application/ports/marcar-ignorado.port';

/**
 * PrismaMarcarIgnoradoRepository — IMarcarIgnoradoWriter (MOV-04).
 *
 * `updateMany` with `WHERE { id, account: { userId } }` is the structural
 * isolation by userId (RNF-SEC-006), the same as the reclassification
 * writer. `count === 0` merges "does not exist" and "not yours" into one
 * TransaccionNoEncontradaError (anti-enumeration). Only `ignorado` changes:
 * the category, bucket and `clasificacionManual` stay as they were.
 */
export class PrismaMarcarIgnoradoRepository implements IMarcarIgnoradoWriter {
  constructor(private readonly prisma: PrismaClient) {}

  async marcar(
    userId: string,
    transaccionId: string,
    ignorado: boolean,
  ): Promise<Result<MarcarIgnoradoResult, TransaccionNoEncontradaError>> {
    const { count } = await this.prisma.transaccion.updateMany({
      where: { id: transaccionId, account: { userId } }, // STRUCTURAL isolation (RNF-SEC-006)
      data: { ignorado },
    });

    if (count === 0) {
      return Result.fail(new TransaccionNoEncontradaError(transaccionId));
    }

    return Result.ok({ id: transaccionId, ignorado });
  }
}
