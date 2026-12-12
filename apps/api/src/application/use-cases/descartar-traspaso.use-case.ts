import { Result } from '../../shared/result';
import { TransaccionNoEncontradaError } from '../../domain/errors/transaccion-no-encontrada.error';
import type { ITraspasoWriter } from '../ports/traspaso.port';

/**
 * DescartarTraspasoUseCase — rule 4: the user rejects a suggested pair. The
 * pair is remembered and never suggested again; each movement can still
 * appear in a different pair. Idempotent.
 */
export class DescartarTraspasoUseCase {
  constructor(private readonly writer: ITraspasoWriter) {}

  async execute(input: {
    userId: string;
    cargoId: string;
    abonoId: string;
  }): Promise<Result<void, TransaccionNoEncontradaError>> {
    const filas = await this.writer.buscarFilas(input.userId, [
      input.cargoId,
      input.abonoId,
    ]);
    const ids = new Set(filas.map((f) => f.id));
    if (!ids.has(input.cargoId) || !ids.has(input.abonoId)) {
      return Result.fail(new TransaccionNoEncontradaError(input.cargoId));
    }
    await this.writer.descartar(input.cargoId, input.abonoId);
    return Result.ok(undefined);
  }
}
