import type { EstadoSuscripcion } from '../../domain/value-objects/plan';

/** Lo que el trabajo diario necesita saber de una suscripción guardada. */
export interface SuscripcionPorVencer {
  readonly userId: string;
  readonly estado: EstadoSuscripcion;
  /** Identificador del producto en la tienda, tal como quedó guardado. */
  readonly producto: string;
  readonly venceEn: Date;
}

/**
 * ISuscripcionesPorVencerReader — las suscripciones guardadas cuyo fin de
 * acceso cae en un rango y que aún no están vencidas (S17.2). Lo usa un
 * trabajo del sistema, no una petición de un usuario: no se filtra por cuenta.
 */
export interface ISuscripcionesPorVencerReader {
  entre(desde: Date, hasta: Date): Promise<SuscripcionPorVencer[]>;
}
