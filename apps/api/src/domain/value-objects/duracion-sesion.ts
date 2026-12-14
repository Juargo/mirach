/**
 * duracion-sesion — funciones de dominio puras (no VO, no estado).
 *
 * Fuente única de verdad para la duración de la sesión (AUTH-04, ADR-006 §6).
 * Puras (sin `Date.now()` interno) para que los tests puedan fijar `ahora`
 * con un reloj determinístico — ninguna función aquí toca el reloj real.
 */

const DIA_MS = 24 * 60 * 60 * 1000;

/**
 * Sesión de una cuenta vinculada (ADR-006 §6): vence tras 30 días sin uso;
 * cada uso la extiende, como máximo hasta `TOPE_SESION_MS` desde su creación.
 */
export const TTL_SESION_MS = 30 * DIA_MS;

/** Tope absoluto de una sesión vinculada, contado desde su creación. */
export const TOPE_SESION_MS = 180 * DIA_MS;

/**
 * `true` cuando una sesión vinculada ya cumplió 180 días desde su creación:
 * vence aunque su `expiresAt` diga otra cosa (por ejemplo, una sesión anónima
 * de 365 días cuya revocación falló al vincular la cuenta). Tope absoluto.
 */
export function superaTope(creadoEn: Date, ahora: Date): boolean {
  return ahora.getTime() >= creadoEn.getTime() + TOPE_SESION_MS;
}

/** Expiración de una sesión vinculada recién emitida. */
export function calcularExpiracion(ahora: Date): Date {
  return new Date(ahora.getTime() + TTL_SESION_MS);
}

/**
 * Una sesión cuyo `expiresAt` ya pasó (o coincide exactamente) se trata como
 * ausente (AUTH-06) — el límite es inclusivo del instante de expiración.
 */
export function estaExpirada(expiresAt: Date, ahora: Date): boolean {
  return ahora.getTime() >= expiresAt.getTime();
}

/**
 * Sesión de una cuenta anónima (ADR-013): 365 días, renovables con el uso.
 * Una cuenta anónima no puede volver a iniciar sesión, así que perder la
 * sesión es perder los datos; por eso dura más y se extiende sola.
 */
export const TTL_SESION_ANONIMA_MS = 365 * 24 * 60 * 60 * 1000;

/** Como máximo una escritura de renovación al día por sesión. */
const INTERVALO_RENOVACION_MS = DIA_MS;

export function calcularExpiracionAnonima(ahora: Date): Date {
  return new Date(ahora.getTime() + TTL_SESION_ANONIMA_MS);
}

/**
 * Nueva expiración de una sesión VIGENTE que se acaba de usar, o `null` si no
 * corresponde escribir. Anónima: 365 días desde ahora, sin tope (ADR-013).
 * Vinculada: 30 días desde ahora, sin pasar de 180 desde su creación.
 *
 * Solo se renueva si eso alarga la sesión más de un día: así hay como máximo
 * una escritura diaria, y una sesión que llegó a su tope deja de escribirse y
 * vence sola. No decide si la sesión sigue viva: eso es `estaExpirada`.
 */
export function calcularRenovacion(
  sesion: { expiresAt: Date; creadoEn: Date; anonima: boolean },
  ahora: Date,
): Date | null {
  const nueva = sesion.anonima
    ? ahora.getTime() + TTL_SESION_ANONIMA_MS
    : Math.min(
        ahora.getTime() + TTL_SESION_MS,
        sesion.creadoEn.getTime() + TOPE_SESION_MS,
      );

  return nueva - sesion.expiresAt.getTime() > INTERVALO_RENOVACION_MS
    ? new Date(nueva)
    : null;
}
