import { TipoConsentimiento } from '../../domain/value-objects/consentimiento';
import { ConsentimientoCartolasRequeridoError } from '../../domain/errors/consentimiento-cartolas-requerido.error';
import { VersionConsentimientoInvalidaError } from '../../domain/errors/version-consentimiento-invalida.error';
import type { IConsentimientoRepository } from '../ports/consentimiento-repository.port';
import { EmisorEventosEnMemoria } from '../../../test/support/emisor-eventos.double';
import {
  AceptarConsentimientoUseCase,
  VerificarConsentimientoCartolasUseCase,
} from './consentimientos.use-case';

function makeRepositorio(vigente = false) {
  return {
    tieneVigente: vi.fn().mockResolvedValue(vigente),
    listar: vi.fn(),
    aceptar: vi.fn(),
    revocar: vi.fn(),
  } satisfies IConsentimientoRepository;
}

describe('VerificarConsentimientoCartolasUseCase', () => {
  it('sin exigir no consulta nada y deja pasar', async () => {
    const repositorio = makeRepositorio();
    const uc = new VerificarConsentimientoCartolasUseCase(repositorio, false);

    const result = await uc.execute({ userId: 'user-1' });

    expect(result.isOk()).toBe(true);
    expect(repositorio.tieneVigente).not.toHaveBeenCalled();
  });

  it('exigido y sin consentimiento vigente: falla', async () => {
    const repositorio = makeRepositorio(false);
    const uc = new VerificarConsentimientoCartolasUseCase(repositorio, true);

    const result = await uc.execute({ userId: 'user-1' });

    expect(result.getError()).toBeInstanceOf(
      ConsentimientoCartolasRequeridoError,
    );
    expect(repositorio.tieneVigente).toHaveBeenCalledWith(
      'user-1',
      TipoConsentimiento.Cartolas,
    );
  });

  it('exigido y con consentimiento vigente: deja pasar', async () => {
    const uc = new VerificarConsentimientoCartolasUseCase(
      makeRepositorio(true),
      true,
    );

    expect((await uc.execute({ userId: 'user-1' })).isOk()).toBe(true);
  });
});

describe('AceptarConsentimientoUseCase', () => {
  it('una versión malformada no llega al repositorio', async () => {
    const repositorio = makeRepositorio();
    const uc = new AceptarConsentimientoUseCase(
      repositorio,
      new EmisorEventosEnMemoria(),
    );

    const result = await uc.execute({
      userId: 'user-1',
      tipo: TipoConsentimiento.Cartolas,
      version: 'con espacio',
    });

    expect(result.getError()).toBeInstanceOf(
      VersionConsentimientoInvalidaError,
    );
    expect(repositorio.aceptar).not.toHaveBeenCalled();
  });

  describe('consentimiento_aceptado (ADR-011 §2, #389)', () => {
    const ACEPTADO_EN = new Date('2026-12-15T12:00:00.000Z');
    const vigente = (tipo: TipoConsentimiento, version: string) => ({
      tipo,
      version,
      aceptadoEn: ACEPTADO_EN,
      revocadoEn: null,
    });

    function armar(previos: ReturnType<typeof vigente>[]) {
      const repositorio = makeRepositorio();
      repositorio.listar.mockResolvedValue(previos);
      repositorio.aceptar.mockImplementation(
        async (_u: string, tipo: TipoConsentimiento, version) =>
          vigente(tipo, version.valor),
      );
      const emisor = new EmisorEventosEnMemoria();
      return {
        uc: new AceptarConsentimientoUseCase(repositorio, emisor),
        emisor,
      };
    }

    it('emits the type of a newly accepted version', async () => {
      const { uc, emisor } = armar([
        vigente(TipoConsentimiento.Cartolas, '2026-01'),
        vigente(TipoConsentimiento.Terminos, '2026-12'),
      ]);

      await uc.execute({
        userId: 'user-1',
        tipo: TipoConsentimiento.Cartolas,
        version: '2026-12',
      });

      expect(emisor.emitidos).toEqual([
        {
          userId: 'user-1',
          evento: {
            nombre: 'consentimiento_aceptado',
            propiedades: { tipo: 'cartolas' },
          },
        },
      ]);
    });

    it('emits nothing when the same version was already in force', async () => {
      const { uc, emisor } = armar([
        vigente(TipoConsentimiento.Cartolas, '2026-12'),
      ]);

      const result = await uc.execute({
        userId: 'user-1',
        tipo: TipoConsentimiento.Cartolas,
        version: '2026-12',
      });

      expect(result.isOk()).toBe(true);
      expect(emisor.emitidos).toEqual([]);
    });

    it('emits again after the same version was revoked', async () => {
      const { uc, emisor } = armar([
        {
          ...vigente(TipoConsentimiento.Cartolas, '2026-12'),
          revocadoEn: ACEPTADO_EN,
        } as never,
      ]);

      await uc.execute({
        userId: 'user-1',
        tipo: TipoConsentimiento.Cartolas,
        version: '2026-12',
      });

      expect(emisor.emitidos).toHaveLength(1);
    });
  });
});
