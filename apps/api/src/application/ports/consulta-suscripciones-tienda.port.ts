import type { SuscripcionDeTienda } from '../../domain/value-objects/suscripcion-de-tienda';
import type { Result } from '../../shared/result';

/** La consulta al proveedor falló; el mensaje nunca lleva el usuario ni la clave. */
export class ConsultaSuscripcionesError extends Error {
  constructor(motivo: string) {
    super(motivo);
    this.name = 'ConsultaSuscripcionesError';
  }
}

/**
 * IConsultaSuscripcionesTienda — las suscripciones de tienda que el proveedor
 * de compras tiene para una cuenta (ADR-012 §2). Una cuenta que el proveedor
 * no conoce es una lista vacía, no un error.
 */
export interface IConsultaSuscripcionesTienda {
  suscripciones(
    userId: string,
  ): Promise<Result<SuscripcionDeTienda[], ConsultaSuscripcionesError>>;
}
