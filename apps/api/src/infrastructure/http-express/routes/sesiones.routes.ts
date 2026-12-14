import type { Router } from 'express';
import type { CerrarSesionesUseCase } from '../../../application/use-cases/cerrar-sesiones.use-case';
import { clearSessionCookie } from '../../http/auth/cookie';

export const CUENTA_ANONIMA = 'CUENTA_ANONIMA';

export interface SesionesRoutesDeps {
  readonly cerrarSesiones: CerrarSesionesUseCase;
  /** Atributo Secure de la cookie de sesión (ADR-029), derivado en app.ts. */
  readonly cookieSecure: boolean;
}

/**
 * registrarSesiones — `DELETE /api/sesiones`: cierra la sesión en todos los
 * dispositivos (AUTH-06, ADR-006 §7). Ruta protegida; el usuario sale
 * siempre de la sesión. Éxito: 204 y se limpia la cookie (inocuo para
 * clientes Bearer); la sesión del llamador también queda revocada.
 *
 * Una cuenta anónima responde 409 `CUENTA_ANONIMA`, nunca 401: un 401 cierra
 * la sesión en la app y la cuenta perdería sus datos (ADR-013).
 */
export function registrarSesiones(
  router: Router,
  deps: SesionesRoutesDeps,
): void {
  router.delete('/sesiones', async (req, res, next) => {
    try {
      const result = await deps.cerrarSesiones.execute({
        userId: req.userId!,
      });

      if (result.isFail()) {
        res
          .status(409)
          .json({ message: result.getError().message, code: CUENTA_ANONIMA });
        return;
      }

      res.setHeader('Set-Cookie', clearSessionCookie(deps.cookieSecure));
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });
}
