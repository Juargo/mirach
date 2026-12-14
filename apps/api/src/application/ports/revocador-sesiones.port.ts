/**
 * IRevocadorSesiones — revoca todas las sesiones de un usuario (AUTH-06,
 * ADR-006 §7). Separado de `ISessionRepository` porque solo
 * `CerrarSesionesUseCase` lo necesita (mismo criterio que `IRenovadorSesion`).
 * Idempotente: un usuario sin sesiones no es un error.
 */
export interface IRevocadorSesiones {
  revocarTodasPorUserId(userId: string): Promise<void>;
}
