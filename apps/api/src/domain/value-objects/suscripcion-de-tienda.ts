import {
  EstadoSuscripcion,
  type Suscripcion,
  type TiendaSuscripcion,
} from './plan';

/**
 * SuscripcionDeTienda — una suscripción como la informa el proveedor de las
 * compras al consultarlo (ADR-012 §2), reducida a lo que el API necesita.
 */
export interface SuscripcionDeTienda {
  /** Id del producto en el proveedor; no es el identificador de la tienda. */
  readonly producto: string;
  readonly tienda: TiendaSuscripcion;
  /** El proveedor dice que hoy da acceso. */
  readonly daAcceso: boolean;
  /** Período de gracia o reintento de cobro. */
  readonly enGracia: boolean;
  /** `false` cuando el usuario canceló la renovación automática. */
  readonly seRenueva: boolean;
  /** Fin del período en curso; `undefined` si el proveedor no lo informa. */
  readonly venceEn: Date | undefined;
}

/** Cuánto se extiende el acceso cuando el proveedor no da una fecha útil. */
export const HORAS_DE_GRACIA_SIN_FECHA = 36;

const MS_POR_HORA = 3_600_000;

function tiempo(suscripcion: SuscripcionDeTienda): number {
  return suscripcion.venceEn?.getTime() ?? Number.NEGATIVE_INFINITY;
}

/** La de fecha más tardía; ante un empate, la primera. */
function masTardia(
  suscripciones: readonly SuscripcionDeTienda[],
): SuscripcionDeTienda {
  return suscripciones.reduce((mejor, actual) =>
    tiempo(actual) > tiempo(mejor) ? actual : mejor,
  );
}

function estadoDe(suscripcion: SuscripcionDeTienda): EstadoSuscripcion {
  if (!suscripcion.daAcceso) {
    return EstadoSuscripcion.Vencida;
  }
  if (suscripcion.enGracia) {
    return EstadoSuscripcion.EnGracia;
  }
  return suscripcion.seRenueva
    ? EstadoSuscripcion.Activa
    : EstadoSuscripcion.Cancelada;
}

/**
 * suscripcionAReconciliar — la suscripción que debe quedar guardada según lo
 * que informa el proveedor (S17): la que da acceso con el período más largo, o
 * sin ninguna que dé acceso, la de período más largo. `undefined` si el
 * proveedor no tiene ninguna: la fecha guardada ya termina el acceso sola.
 *
 * Si da acceso pero su fecha falta o ya pasó (el proveedor no documenta qué
 * fecha informa durante la gracia), el acceso se sostiene 36 horas desde
 * `ahora`, hasta la próxima corrida.
 */
export function suscripcionAReconciliar(
  suscripciones: readonly SuscripcionDeTienda[],
  ahora: Date,
): Suscripcion | undefined {
  if (suscripciones.length === 0) {
    return undefined;
  }
  const conAcceso = suscripciones.filter((s) => s.daAcceso);
  const elegida = masTardia(conAcceso.length > 0 ? conAcceso : suscripciones);

  let venceEn = elegida.venceEn ?? ahora;
  if (elegida.daAcceso && venceEn.getTime() <= ahora.getTime()) {
    venceEn = new Date(
      ahora.getTime() + HORAS_DE_GRACIA_SIN_FECHA * MS_POR_HORA,
    );
  }
  return {
    estado: estadoDe(elegida),
    producto: elegida.producto,
    tienda: elegida.tienda,
    venceEn,
  };
}
