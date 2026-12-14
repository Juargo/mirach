import type { DetalleIngesta } from '../../../application/ports/detalle-ingesta.port';
import { aIngestaListItemDto, IngestaListItemDto } from './ingesta-list.dto';
import {
  aMovimientoMesItemDto,
  MovimientoMesItemDto,
} from './movimiento-mes.dto';

/**
 * IngestaDetalleDto — contract of `GET /api/ingestas/{id}` (#143, screen 46).
 *
 * `ingesta` is the same shape as a list item; each movement is the same
 * shape as a `GET /api/movimientos` item, so the clients reuse both models.
 * Money is a BigInt-safe decimal string, never a JSON number.
 */
export interface IngestaDetalleDto {
  readonly ingesta: IngestaListItemDto;
  readonly resumen: {
    readonly desde: string | null;
    readonly hasta: string | null;
    readonly totalCargos: string;
    readonly totalAbonos: string;
  };
  readonly transacciones: ReadonlyArray<MovimientoMesItemDto>;
}

export function aIngestaDetalleDto(d: DetalleIngesta): IngestaDetalleDto {
  return {
    ingesta: aIngestaListItemDto(d.ingesta),
    resumen: {
      desde: d.resumen.desde?.toISOString() ?? null,
      hasta: d.resumen.hasta?.toISOString() ?? null,
      totalCargos: String(d.resumen.totalCargos),
      totalAbonos: String(d.resumen.totalAbonos),
    },
    transacciones: d.transacciones.map(aMovimientoMesItemDto),
  };
}
