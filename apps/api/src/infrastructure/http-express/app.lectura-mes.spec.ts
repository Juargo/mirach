import request from 'supertest';
import { createApp } from './app';
import { Result } from '../../shared/result';
import { PeriodoInvalidoError } from '../../domain/errors/periodo-invalido.error';
import { Bucket } from '../../domain/value-objects/bucket';
import { PeriodoMes } from '../../domain/value-objects/periodo-mes';
import type { ObtenerLecturaMesResult } from '../../application/use-cases/obtener-lectura-mes.use-case';
import type { Container } from '../../composition/container';
import { buildTestEnv } from '../../../test/support/env.fixture';
import { ventanaPlanGratisDoble } from '../../../test/support/ventana-plan-gratis.double';
import { lecturaMesResponseSchema } from './schemas/lectura-mes.schema';

/**
 * GET /api/resumen/lectura (#326) mounted in the real app: auth chain, the
 * session's userId reaching the use case (RNF-SEC-006), the free plan month
 * window, and the response against its contract. Hermetic: fake container.
 */
const LECTURA_OK: ObtenerLecturaMesResult = {
  periodoMes: PeriodoMes.crear('2026-10').getValue(),
  datosHasta: new Date('2026-10-18T12:00:00.000Z'),
  cantidadDesconocido: 3,
  lectura: {
    sinGastar: 0n,
    frase: {
      texto:
        'Gastaste $80.000 más de lo que te propusiste en gustos. $50.000 son movimientos sin clasificar.',
      bloque: Bucket.Deseos,
      monto: 80_000n,
      montoDesconocido: 50_000n,
      desvioBp: 800n,
      desvioDesconocidoBp: 500n,
    },
  },
};

function fakeContainer(
  ventana = ventanaPlanGratisDoble(),
  resultado: unknown = Result.ok(LECTURA_OK),
): Container {
  return {
    validarSesion: {
      execute: vi
        .fn()
        .mockResolvedValue(Result.ok({ userId: 'user-de-sesion' })),
    },
    obtenerLecturaMes: { execute: vi.fn().mockResolvedValue(resultado) },
    ventanaPlanGratis: ventana,
    shutdown: async () => {},
  } as unknown as Container;
}

describe('GET /api/resumen/lectura (#326)', () => {
  const KEY = 'k'.repeat(64);
  const testEnv = buildTestEnv({ API_KEY: KEY });
  const pedir = (c: Container, ruta = '/api/resumen/lectura') =>
    request(createApp(c, testEnv))
      .get(ruta)
      .set('x-api-key', KEY)
      .set('Authorization', 'Bearer token-valido');

  it('401 without x-api-key', async () => {
    const res = await request(createApp(fakeContainer(), testEnv))
      .get('/api/resumen/lectura')
      .set('Authorization', 'Bearer t');
    expect(res.status).toBe(401);
  });

  it('401 with the api key but no session', async () => {
    const res = await request(createApp(fakeContainer(), testEnv))
      .get('/api/resumen/lectura')
      .set('x-api-key', KEY);
    expect(res.status).toBe(401);
  });

  it('200: the userId of the session reaches the use case, never one from the request', async () => {
    const c = fakeContainer();
    const res = await pedir(c, '/api/resumen/lectura?userId=otro');

    expect(res.status).toBe(200);
    expect(c.obtenerLecturaMes.execute).toHaveBeenCalledWith({
      userId: 'user-de-sesion',
      periodo: undefined,
    });
  });

  it('200: the body carries the text and the figures, and matches its contract', async () => {
    const res = await pedir(
      fakeContainer(),
      '/api/resumen/lectura?periodo=2026-10',
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      periodo: '2026-10',
      fechaInicio: '2026-10-01',
      fechaFin: '2026-10-31',
      datosHasta: '2026-10-18',
      sinGastar: '0',
      cantidadDesconocido: 3,
      frase: {
        texto:
          'Gastaste $80.000 más de lo que te propusiste en gustos. $50.000 son movimientos sin clasificar.',
        bloque: 'Deseos',
        monto: '80000',
        montoDesconocido: '50000',
        desvioBp: 800,
        desvioDesconocidoBp: 500,
      },
    });
    expect(() => lecturaMesResponseSchema.parse(res.body)).not.toThrow();
  });

  it('200 with nulls for a month without income or movements', async () => {
    const res = await pedir(
      fakeContainer(
        ventanaPlanGratisDoble(),
        Result.ok({
          ...LECTURA_OK,
          datosHasta: null,
          cantidadDesconocido: 0,
          lectura: { sinGastar: null, frase: null },
        }),
      ),
    );

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      datosHasta: null,
      sinGastar: null,
      cantidadDesconocido: 0,
      frase: null,
    });
    expect(() => lecturaMesResponseSchema.parse(res.body)).not.toThrow();
  });

  it('400 scrubbed for a malformed periodo', async () => {
    const res = await pedir(
      fakeContainer(
        ventanaPlanGratisDoble(),
        Result.fail(new PeriodoInvalidoError('not-a-date')),
      ),
      '/api/resumen/lectura?periodo=not-a-date',
    );

    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toContain('not-a-date');
  });

  it('403 for a month outside the free plan window, before anything is read', async () => {
    const c = fakeContainer(
      ventanaPlanGratisDoble({ plus: false, ancla: '2026-10' }),
    );
    const res = await pedir(c, '/api/resumen/lectura?periodo=2026-01');

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('PLAN_PLUS_REQUERIDO');
    expect(c.obtenerLecturaMes.execute).not.toHaveBeenCalled();
  });
});
