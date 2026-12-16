import { Bucket } from './bucket';

/**
 * How a confirmed statement was classified, for the classification quality
 * KPI (ADR-011 §1): the spending rows stored and how many of them landed in
 * the default "Desconocido". Counts only, never amounts.
 *
 * Same rule as the preview summary (`agruparClasificacionPreview`): income
 * rows count in neither, and a spending row without a category counts as
 * desconocido.
 */
export interface ConteoClasificacion {
  readonly movimientos: number;
  readonly desconocidos: number;
}

export function contarClasificacion(
  filas: ReadonlyArray<{
    readonly bucket: Bucket | null;
    readonly categoriaId: string | null;
  }>,
  categoriaDesconocidaId: string,
): ConteoClasificacion {
  let movimientos = 0;
  let desconocidos = 0;
  for (const fila of filas) {
    if (fila.bucket === Bucket.Ingreso) continue;
    movimientos += 1;
    if (
      fila.categoriaId === null ||
      fila.categoriaId === categoriaDesconocidaId
    ) {
      desconocidos += 1;
    }
  }
  return { movimientos, desconocidos };
}
