import { Result } from '../../shared/result';
import { TransaccionNoEncontradaError } from '../../domain/errors/transaccion-no-encontrada.error';
import {
  IMarcarIgnoradoWriter,
  MarcarIgnoradoResult,
} from '../ports/marcar-ignorado.port';

/**
 * MarcarMovimientoIgnoradoUseCase — MOV-04: mark or unmark a movement as
 * ignored. An ignored movement stays visible with a mark and no longer counts
 * in totals or percentages; the read paths apply that rule.
 *
 * Thin delegate, like ReclasificarTransaccionUseCase: the writer isolates by
 * `userId` in its WHERE clause. Never throws.
 */
export class MarcarMovimientoIgnoradoUseCase {
  constructor(private readonly writer: IMarcarIgnoradoWriter) {}

  async execute(input: {
    userId: string;
    transaccionId: string;
    ignorado: boolean;
  }): Promise<Result<MarcarIgnoradoResult, TransaccionNoEncontradaError>> {
    return this.writer.marcar(
      input.userId,
      input.transaccionId,
      input.ignorado,
    );
  }
}
