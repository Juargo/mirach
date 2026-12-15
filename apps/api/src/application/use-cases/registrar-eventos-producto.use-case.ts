import { Result } from '../../shared/result';
import type {
  ContextoEventos,
  EventoProducto,
} from '../../domain/value-objects/evento-producto';
import type { IEventoProductoRepository } from '../ports/evento-producto-repository.port';

/** RegistrarEventosProductoUseCase — `POST /api/eventos` (ADR-011 §2, SOP-03). */
export class RegistrarEventosProductoUseCase {
  constructor(private readonly repositorio: IEventoProductoRepository) {}

  async execute(input: {
    userId: string;
    contexto: ContextoEventos;
    eventos: readonly EventoProducto[];
  }): Promise<Result<void, never>> {
    await this.repositorio.registrar(
      input.userId,
      input.contexto,
      input.eventos,
    );
    return Result.ok(undefined);
  }
}
