import { ReconciliarSuscripcionesUseCase } from './reconciliar-suscripciones.use-case';
import {
  ConsultaSuscripcionesError,
  type IConsultaSuscripcionesTienda,
} from '../ports/consulta-suscripciones-tienda.port';
import type {
  CambioDerechosAplicable,
  IDerechosPlusWriter,
  ResultadoCambioDerechos,
} from '../ports/derechos-plus-writer.port';
import type {
  ISuscripcionesPorVencerReader,
  SuscripcionPorVencer,
} from '../ports/suscripciones-por-vencer-reader.port';
import {
  EstadoSuscripcion,
  TiendaSuscripcion,
} from '../../domain/value-objects/plan';
import type { SuscripcionDeTienda } from '../../domain/value-objects/suscripcion-de-tienda';
import { Result } from '../../shared/result';
import { FakeLogger } from '../../../test/support/logger.double';

const AHORA = new Date('2026-12-10T12:00:00.000Z');
const HORA = 3_600_000;
const FUTURO = new Date('2027-01-10T12:00:00.000Z');

const guardada = (
  userId: string,
  cambios: Partial<SuscripcionPorVencer> = {},
): SuscripcionPorVencer => ({
  userId,
  estado: EstadoSuscripcion.Activa,
  producto: 'plus_mensual',
  venceEn: new Date(AHORA.getTime() + 2 * HORA),
  ...cambios,
});

const deTienda = (
  cambios: Partial<SuscripcionDeTienda> = {},
): SuscripcionDeTienda => ({
  producto: 'plus_mensual',
  tienda: TiendaSuscripcion.AppStore,
  daAcceso: true,
  enGracia: false,
  seRenueva: true,
  venceEn: FUTURO,
  ...cambios,
});

type Respuesta = Result<SuscripcionDeTienda[], ConsultaSuscripcionesError>;

function crear(
  pendientes: SuscripcionPorVencer[],
  respuestas: Record<string, Respuesta | Error> = {},
  resultadoWriter: ResultadoCambioDerechos = 'aplicado',
) {
  const lector: ISuscripcionesPorVencerReader = {
    entre: vi.fn().mockResolvedValue(pendientes),
  };
  const tienda: IConsultaSuscripcionesTienda = {
    suscripciones: vi.fn(async (userId: string) => {
      const respuesta = respuestas[userId] ?? Result.ok([deTienda()]);
      if (respuesta instanceof Error) {
        throw respuesta;
      }
      return respuesta;
    }),
  };
  const aplicadas: Array<{ id: string; cambio: CambioDerechosAplicable }> = [];
  const derechos: IDerechosPlusWriter = {
    aplicar: vi.fn(async (id, cambio) => {
      aplicadas.push({ id, cambio });
      return resultadoWriter;
    }),
  };
  const logger = new FakeLogger();
  const useCase = new ReconciliarSuscripcionesUseCase(
    lector,
    tienda,
    derechos,
    { ahora: () => AHORA },
    logger,
  );
  return { lector, tienda, derechos, aplicadas, logger, useCase };
}

describe('ReconciliarSuscripcionesUseCase', () => {
  it('lee las que vencen entre hace 3 días y dentro de 24 horas', async () => {
    const { lector, useCase } = crear([]);

    const resumen = await useCase.execute();

    expect(lector.entre).toHaveBeenCalledExactlyOnceWith(
      new Date('2026-12-07T12:00:00.000Z'),
      new Date('2026-12-11T12:00:00.000Z'),
    );
    expect(resumen).toEqual({
      revisadas: 0,
      cambiadas: 0,
      sinCambio: 0,
      fallidas: 0,
    });
  });

  it('guarda lo que dice la tienda con el id y la hora de la corrida', async () => {
    const { aplicadas, useCase } = crear([guardada('user-1')]);

    const resumen = await useCase.execute();

    expect(resumen).toEqual({
      revisadas: 1,
      cambiadas: 1,
      sinCambio: 0,
      fallidas: 0,
    });
    expect(aplicadas).toEqual([
      {
        id: 'reconciliacion:user-1:2026-12-10T12:00:00.000Z',
        cambio: {
          tipo: 'suscripcion',
          usuarios: ['user-1'],
          suscripcion: {
            estado: EstadoSuscripcion.Activa,
            producto: 'plus_mensual',
            tienda: TiendaSuscripcion.AppStore,
            venceEn: FUTURO,
          },
          ocurridoEn: AHORA,
        },
      },
    ]);
  });

  it('conserva el producto guardado: la tienda informa su id interno, no el de la tienda', async () => {
    const { aplicadas, useCase } = crear(
      [guardada('user-1', { producto: 'plus_anual' })],
      { 'user-1': Result.ok([deTienda({ producto: 'prod1a2b3c4d5e' })]) },
    );

    await useCase.execute();

    expect(aplicadas).toHaveLength(1);
    expect(aplicadas[0].cambio).toMatchObject({
      suscripcion: { producto: 'plus_anual' },
    });
  });

  it('el id del evento es distinto por cuenta', async () => {
    const { aplicadas, useCase } = crear([guardada('a'), guardada('b')]);

    await useCase.execute();

    expect(new Set(aplicadas.map((a) => a.id)).size).toBe(2);
  });

  it('una suscripción vencida en la tienda se guarda como vencida', async () => {
    const { aplicadas, useCase } = crear([guardada('user-1')], {
      'user-1': Result.ok([
        deTienda({
          daAcceso: false,
          venceEn: new Date('2026-12-10T10:00:00Z'),
        }),
      ]),
    });

    await useCase.execute();

    expect(aplicadas[0]?.cambio).toMatchObject({
      suscripcion: {
        estado: EstadoSuscripcion.Vencida,
        venceEn: new Date('2026-12-10T10:00:00Z'),
      },
    });
  });

  it('con acceso y fecha pasada en la tienda: sostiene 36 horas', async () => {
    const { aplicadas, useCase } = crear([guardada('user-1')], {
      'user-1': Result.ok([
        deTienda({ venceEn: new Date('2026-12-09T00:00:00Z') }),
      ]),
    });

    await useCase.execute();

    expect(aplicadas[0]?.cambio).toMatchObject({
      suscripcion: { venceEn: new Date('2026-12-12T00:00:00.000Z') },
    });
  });

  describe('sin cambio (S17.5)', () => {
    it('una cuenta que la tienda no conoce o sin suscripciones no escribe nada', async () => {
      const { derechos, useCase } = crear([guardada('a')], {
        a: Result.ok([]),
      });

      const resumen = await useCase.execute();

      expect(derechos.aplicar).not.toHaveBeenCalled();
      expect(resumen).toMatchObject({
        revisadas: 1,
        sinCambio: 1,
        cambiadas: 0,
      });
    });

    it('el mismo estado y la misma fecha no escribe nada', async () => {
      const { derechos, useCase } = crear(
        [guardada('a', { venceEn: FUTURO })],
        {},
      );

      const resumen = await useCase.execute();

      expect(derechos.aplicar).not.toHaveBeenCalled();
      expect(resumen).toMatchObject({ sinCambio: 1, cambiadas: 0 });
    });

    it('misma fecha con otro estado sí cambia', async () => {
      const { aplicadas, useCase } = crear(
        [guardada('a', { venceEn: FUTURO })],
        { a: Result.ok([deTienda({ seRenueva: false })]) },
      );

      const resumen = await useCase.execute();

      expect(aplicadas).toHaveLength(1);
      expect(resumen.cambiadas).toBe(1);
    });

    it.each<ResultadoCambioDerechos>([
      'obsoleto',
      'duplicado',
      'usuario_desconocido',
    ])('el escritor responde %s: cuenta como sin cambio', async (resultado) => {
      const { useCase } = crear([guardada('a')], {}, resultado);

      expect(await useCase.execute()).toMatchObject({
        cambiadas: 0,
        sinCambio: 1,
        fallidas: 0,
      });
    });
  });

  describe('fallos (S17.6)', () => {
    it('una cuenta que falla se cuenta, se loguea sin el usuario y no detiene a las demás', async () => {
      const { aplicadas, logger, useCase } = crear(
        [guardada('secreto-usuario-1'), guardada('b')],
        {
          'secreto-usuario-1': Result.fail(
            new ConsultaSuscripcionesError('RevenueCat respondió 500'),
          ),
        },
      );

      const resumen = await useCase.execute();

      expect(resumen).toEqual({
        revisadas: 2,
        cambiadas: 1,
        sinCambio: 0,
        fallidas: 1,
      });
      expect(aplicadas.map((a) => a.cambio)).toMatchObject([
        { usuarios: ['b'] },
      ]);
      expect(logger.calls).toHaveLength(1);
      expect(logger.calls[0]).toMatchObject({
        level: 'warn',
        context: { motivo: 'RevenueCat respondió 500' },
      });
      expect(JSON.stringify(logger.calls)).not.toContain('secreto-usuario-1');
    });

    it('un fallo al guardar también cuenta como fallida y sigue', async () => {
      const { derechos, logger, useCase } = crear([
        guardada('a'),
        guardada('b'),
      ]);
      vi.mocked(derechos.aplicar)
        .mockRejectedValueOnce(new Error('conexión caída para a'))
        .mockResolvedValueOnce('aplicado');

      const resumen = await useCase.execute();

      expect(resumen).toMatchObject({ cambiadas: 1, fallidas: 1 });
      expect(JSON.stringify(logger.calls)).not.toContain('conexión caída');
    });
  });
});
