import { Result } from '../../shared/result';
import { IngestaNoEncontradaError } from '../../domain/errors/ingesta-no-encontrada.error';
import type {
  DetalleIngesta,
  IIngestaPorIdReader,
  IMovimientosIngestaReader,
  ResumenIngesta,
} from '../ports/detalle-ingesta.port';
import type { MovimientoMesRow } from '../ports/movimientos-mes.port';
import type { ILogger } from '../ports/logger.port';

/**
 * ObtenerIngestaUseCase — detalle de una ingesta (#143, pantalla 46): sus
 * datos, lo que trajo y un resumen, para ver qué se va a borrar antes de
 * borrarlo (IMP-22).
 *
 * Una ingesta ajena o inexistente es `IngestaNoEncontradaError` (404 sin
 * distinguir, como el borrado). Una FALLIDA no trajo movimientos: no se
 * consultan. Los totales suman todo lo que trajo la cartola, marcas
 * incluidas (ignorado, traspaso, sobregiro): describen el archivo, no el
 * presupuesto.
 */
export class ObtenerIngestaUseCase {
  constructor(
    private readonly ingestas: IIngestaPorIdReader,
    private readonly movimientos: IMovimientosIngestaReader,
    private readonly logger: ILogger,
  ) {}

  async execute(input: {
    userId: string;
    ingestaId: string;
  }): Promise<Result<DetalleIngesta, IngestaNoEncontradaError>> {
    const ingesta = await this.ingestas.buscarPorId(
      input.userId,
      input.ingestaId,
    );
    if (ingesta === null) {
      this.logger.debug('obtener-ingesta: not found');
      return Result.fail(new IngestaNoEncontradaError(input.ingestaId));
    }

    const transacciones =
      ingesta.estado === 'PROCESADA'
        ? await this.movimientos.findPorIngesta(input.userId, input.ingestaId)
        : [];

    return Result.ok({
      ingesta,
      resumen: resumir(transacciones),
      transacciones,
    });
  }
}

function resumir(
  transacciones: ReadonlyArray<MovimientoMesRow>,
): ResumenIngesta {
  let desde: Date | null = null;
  let hasta: Date | null = null;
  let totalCargos = 0n;
  let totalAbonos = 0n;
  for (const tx of transacciones) {
    if (desde === null || tx.fecha < desde) desde = tx.fecha;
    if (hasta === null || tx.fecha > hasta) hasta = tx.fecha;
    totalCargos += tx.cargo;
    totalAbonos += tx.abono;
  }
  return { desde, hasta, totalCargos, totalAbonos };
}
