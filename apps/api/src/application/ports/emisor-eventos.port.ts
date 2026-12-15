import type { EmisionEventoServidor } from '../../domain/value-objects/evento-producto';

/**
 * IEmisorEventos — product events emitted by the use cases (ADR-011 §2, #389).
 *
 * Best-effort, like `ILogger`: `emitir` returns at once and never throws, and a
 * failed write never changes the use case's result. A use case emits only
 * after its work succeeded.
 */
export interface IEmisorEventos {
  emitir(emision: EmisionEventoServidor): void;
}
