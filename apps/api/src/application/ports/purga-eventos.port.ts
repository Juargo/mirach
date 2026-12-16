/**
 * IPurgaEventos — deletes the product events past their retention
 * (ADR-011 §2). Separate from `IEventoProductoRepository` because only the
 * retention job deletes by date.
 */
export interface IPurgaEventos {
  /** Deletes every event that happened before `corte`; returns how many. */
  borrarAnterioresA(corte: Date): Promise<number>;
}
