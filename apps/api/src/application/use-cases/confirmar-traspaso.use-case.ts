import { Result } from '../../shared/result';
import { motivoNoTraspaso } from '../../domain/value-objects/traspaso';
import { TransaccionNoEncontradaError } from '../../domain/errors/transaccion-no-encontrada.error';
import { TraspasoInvalidoError } from '../../domain/errors/traspaso-invalido.error';
import { TraspasoYaConfirmadoError } from '../../domain/errors/traspaso-ya-confirmado.error';
import type { ITraspasoWriter } from '../ports/traspaso.port';

export type ConfirmarTraspasoError =
  | TransaccionNoEncontradaError
  | TraspasoInvalidoError
  | TraspasoYaConfirmadoError;

/**
 * ConfirmarTraspasoUseCase — rule 4: the user confirms that a charge and a
 * credit are one transfer between their own accounts. Both rows are looked up
 * by `userId` (a row of someone else is a 404, like a missing one); the
 * criteria are the same domain function the suggestions use.
 */
export class ConfirmarTraspasoUseCase {
  constructor(private readonly writer: ITraspasoWriter) {}

  async execute(input: {
    userId: string;
    cargoId: string;
    abonoId: string;
  }): Promise<Result<{ id: string }, ConfirmarTraspasoError>> {
    const filas = await this.writer.buscarFilas(input.userId, [
      input.cargoId,
      input.abonoId,
    ]);
    const cargo = filas.find((f) => f.id === input.cargoId);
    const abono = filas.find((f) => f.id === input.abonoId);
    if (!cargo || !abono) {
      return Result.fail(new TransaccionNoEncontradaError(input.cargoId));
    }

    const motivo = motivoNoTraspaso(cargo, abono);
    if (motivo === 'YA_EN_TRASPASO') {
      return Result.fail(new TraspasoYaConfirmadoError());
    }
    if (motivo !== null) {
      return Result.fail(new TraspasoInvalidoError());
    }

    return this.writer.crear(input.cargoId, input.abonoId);
  }
}
