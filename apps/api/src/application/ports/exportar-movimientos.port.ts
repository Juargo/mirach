import type { MovimientoMesRow } from './movimientos-mes.port';

/**
 * IExportarMovimientosReader — every movement of one user, for the export
 * (PRI-04, #327). No period and no plan window: exporting is the user's right
 * over their own data. Rows come decrypted and isolated by `userId` in the
 * query, ordered by date and then id.
 */
export interface IExportarMovimientosReader {
  findTodos(userId: string): Promise<ReadonlyArray<MovimientoMesRow>>;
}
