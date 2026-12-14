import { CerrarSesionesUseCase } from './cerrar-sesiones.use-case';
import { CerrarSesionesCuentaAnonimaError } from '../../domain/errors/cerrar-sesiones-cuenta-anonima.error';
import { NoOpLogger } from '../../../test/support/logger.double';

// ──────────────────────────────────────────────────────────────────────────────
// Unit tests — CerrarSesionesUseCase (AUTH-06, ADR-006 §7). Mocked ports.
// ──────────────────────────────────────────────────────────────────────────────

function makeUseCase(esAnonima: boolean) {
  const cuentas = { esAnonima: vi.fn().mockResolvedValue(esAnonima) };
  const revocador = {
    revocarTodasPorUserId: vi.fn().mockResolvedValue(undefined),
  };
  const uc = new CerrarSesionesUseCase(cuentas, revocador, new NoOpLogger());
  return { uc, cuentas, revocador };
}

describe('CerrarSesionesUseCase', () => {
  it('a linked account: revokes every session of that user, the caller included', async () => {
    const { uc, cuentas, revocador } = makeUseCase(false);

    const result = await uc.execute({ userId: 'user-1' });

    expect(result.isOk()).toBe(true);
    expect(cuentas.esAnonima).toHaveBeenCalledWith('user-1');
    expect(revocador.revocarTodasPorUserId).toHaveBeenCalledWith('user-1');
  });

  it('an anonymous account: fails and revokes nothing (ADR-013, closing it loses its data)', async () => {
    const { uc, revocador } = makeUseCase(true);

    const result = await uc.execute({ userId: 'anon-1' });

    expect(result.isFail()).toBe(true);
    expect(result.getError()).toBeInstanceOf(CerrarSesionesCuentaAnonimaError);
    expect(revocador.revocarTodasPorUserId).not.toHaveBeenCalled();
  });
});
