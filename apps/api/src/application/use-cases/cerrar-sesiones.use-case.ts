import { Result } from '../../shared/result';
import { CerrarSesionesCuentaAnonimaError } from '../../domain/errors/cerrar-sesiones-cuenta-anonima.error';
import type { ICuentaAnonimaRepository } from '../ports/cuenta-anonima-repository.port';
import type { IRevocadorSesiones } from '../ports/revocador-sesiones.port';
import type { ILogger } from '../ports/logger.port';

/**
 * CerrarSesionesUseCase — cierra la sesión en todos los dispositivos
 * (AUTH-06, ADR-006 §7). Revoca TODAS las sesiones del usuario, la del
 * llamador incluida: la app vuelve a la bienvenida.
 *
 * Una cuenta anónima se rechaza sin tocar nada (ADR-013): sin Apple, Google
 * ni contraseña no tiene cómo volver a entrar y perdería sus datos. La app
 * tampoco le ofrece el botón; esto es la defensa del lado del servidor.
 */
export class CerrarSesionesUseCase {
  constructor(
    private readonly cuentas: Pick<ICuentaAnonimaRepository, 'esAnonima'>,
    private readonly revocador: IRevocadorSesiones,
    private readonly logger: ILogger,
  ) {}

  async execute(input: {
    userId: string;
  }): Promise<Result<void, CerrarSesionesCuentaAnonimaError>> {
    if (await this.cuentas.esAnonima(input.userId)) {
      this.logger.warn('cerrar sesiones: rejected for an anonymous account');
      return Result.fail(new CerrarSesionesCuentaAnonimaError());
    }

    await this.revocador.revocarTodasPorUserId(input.userId);
    this.logger.debug('cerrar sesiones: every session revoked');
    return Result.ok(undefined);
  }
}
