/**
 * CerrarSesionesCuentaAnonimaError — error de dominio.
 *
 * Una cuenta anónima no puede cerrar sus sesiones (AUTH-06): no tiene con qué
 * volver a entrar, así que cerrarlas equivale a perder sus datos (ADR-013).
 * Primero tiene que vincularse con Apple o Google.
 */
export class CerrarSesionesCuentaAnonimaError extends Error {
  constructor() {
    super(
      'Una cuenta sin vincular no puede cerrar sesión: perderías tus datos. Vincúlala con Apple o Google primero.',
    );
    this.name = 'CerrarSesionesCuentaAnonimaError';
  }
}
