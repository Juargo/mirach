import type { IngestaResumen } from './listar-ingestas.port';
import type { MovimientoMesRow } from './movimientos-mes.port';

/**
 * Detalle de una ingesta (#143, pantalla 46, IMP-09/IMP-22).
 *
 * `buscarPorId` aísla por el `Ingesta.userId` directo (RNF-SEC-006), como la
 * lista y el borrado: una ingesta de otro usuario, o inexistente, es `null`.
 */
export interface IIngestaPorIdReader {
  buscarPorId(
    userId: string,
    ingestaId: string,
  ): Promise<IngestaResumen | null>;
}

/** Los movimientos que trajo una ingesta, con la misma forma que el mes. */
export interface IMovimientosIngestaReader {
  findPorIngesta(
    userId: string,
    ingestaId: string,
  ): Promise<ReadonlyArray<MovimientoMesRow>>;
}

/** Período cubierto y totales exactos (BigInt) de lo que trajo la cartola. */
export interface ResumenIngesta {
  readonly desde: Date | null;
  readonly hasta: Date | null;
  readonly totalCargos: bigint;
  readonly totalAbonos: bigint;
}

export interface DetalleIngesta {
  readonly ingesta: IngestaResumen;
  readonly resumen: ResumenIngesta;
  readonly transacciones: ReadonlyArray<MovimientoMesRow>;
}
