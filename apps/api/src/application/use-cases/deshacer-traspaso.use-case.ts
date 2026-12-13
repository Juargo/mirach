import { Result } from '../../shared/result';
import { TraspasoNoEncontradoError } from '../../domain/errors/traspaso-no-encontrado.error';
import type { ITraspasoWriter } from '../ports/traspaso.port';

/** DeshacerTraspasoUseCase — rule 4: undo a confirmed transfer; both movements count again. */
export class DeshacerTraspasoUseCase {
  constructor(private readonly writer: ITraspasoWriter) {}

  execute(input: {
    userId: string;
    traspasoId: string;
  }): Promise<Result<void, TraspasoNoEncontradoError>> {
    return this.writer.deshacer(input.userId, input.traspasoId);
  }
}
