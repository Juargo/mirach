/**
 * Product events are kept 13 months (ADR-011 §2): enough to compare a month
 * with the same month of the previous year.
 */
export const MESES_RETENCION_EVENTOS = 13;

/**
 * The instant before which an event is past its retention: the same UTC day
 * and time 13 months earlier, or the last day of that month when it is
 * shorter (31 March gives 28 or 29 February).
 */
export function corteRetencionEventos(ahora: Date): Date {
  const mesesTotales =
    ahora.getUTCFullYear() * 12 + ahora.getUTCMonth() - MESES_RETENCION_EVENTOS;
  const anio = Math.floor(mesesTotales / 12);
  const mes = mesesTotales % 12;
  const ultimoDia = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  return new Date(
    Date.UTC(
      anio,
      mes,
      Math.min(ahora.getUTCDate(), ultimoDia),
      ahora.getUTCHours(),
      ahora.getUTCMinutes(),
      ahora.getUTCSeconds(),
      ahora.getUTCMilliseconds(),
    ),
  );
}
