import type {
  ContextoEventos,
  EventoProducto,
} from '../../domain/value-objects/evento-producto';

/**
 * IEventoProductoRepository — stores product events (ADR-011 §2). The events
 * are deleted with the account and moved on an account merge, by those
 * repositories.
 */
export interface IEventoProductoRepository {
  /** Stores the whole batch for the user, or nothing. */
  registrar(
    userId: string,
    contexto: ContextoEventos,
    eventos: readonly EventoProducto[],
  ): Promise<void>;
}
