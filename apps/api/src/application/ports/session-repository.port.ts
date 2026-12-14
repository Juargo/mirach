/** SesionPersistida — proyección mínima de una sesión almacenada, para validación. */
export interface SesionPersistida {
  readonly userId: string;
  readonly expiresAt: Date;
  /** Emisión de la sesión: el tope de 180 días se cuenta desde aquí (ADR-006 §6). */
  readonly creadoEn: Date;
  /**
   * `true` cuando el dueño es una cuenta anónima (ADR-013): sin `appleSub`,
   * `googleSub` ni `passwordHash`. Ausente equivale a `false`.
   */
  readonly anonima?: boolean;
}

/**
 * ISessionRepository — puerto de persistencia de sesiones (AUTH-04, AUTH-06, AUTH-07).
 *
 * `revocarPorTokenHash` es idempotente — revocar dos veces el mismo hash (o un
 * hash inexistente) no falla; simplemente no hay fila que revocar.
 */
export interface ISessionRepository {
  crear(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void>;
  buscarPorTokenHash(tokenHash: string): Promise<SesionPersistida | null>;
  revocarPorTokenHash(tokenHash: string): Promise<void>;
  /**
   * PERF040-06. Revoca TODAS las sesiones del usuario MENOS la del hash
   * dado. Idempotente (`deleteMany`). `tokenHashActual` vacío borraría
   * también la del llamador — ver design.md §4.3/F7 (degradado, no
   * peligroso: el nuevo password igual funciona).
   */
  revocarOtrasPorUserId(userId: string, tokenHashActual: string): Promise<void>;
}

/** Injection token — interfaces are erased at runtime. */
export const SESSION_REPOSITORY = 'ISessionRepository';
