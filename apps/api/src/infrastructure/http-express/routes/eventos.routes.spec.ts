import express, { type Express } from 'express';
import request from 'supertest';
import { registrarEventos } from './eventos.routes';
import { Result } from '../../../shared/result';
import { errorMiddleware } from '../middleware/error.middleware';
import type { RegistrarEventosProductoUseCase } from '../../../application/use-cases/registrar-eventos-producto.use-case';

function app(
  registrar: Pick<RegistrarEventosProductoUseCase, 'execute'>,
): Express {
  const expressApp = express();
  expressApp.use(express.json());
  const router = express.Router();
  router.use((req, _res, next) => {
    req.userId = 'user-x';
    next();
  });
  registrarEventos(router, {
    registrar: registrar as RegistrarEventosProductoUseCase,
  });
  expressApp.use('/api', router);
  expressApp.use(errorMiddleware);
  return expressApp;
}

const body = {
  eventos: [
    {
      nombre: 'respuesta_te_sirvio',
      ocurridoEn: '2026-12-14T15:04:05.000Z',
      propiedades: { respuesta: 'no' },
    },
  ],
};

const ok = () => ({ execute: vi.fn().mockResolvedValue(Result.ok(undefined)) });

describe('registrarEventos — POST /api/eventos (ADR-011 §2, SOP-03)', () => {
  it('204 with no body; the user comes from the session and the context from the app headers', async () => {
    const uc = ok();

    const res = await request(app(uc))
      .post('/api/eventos')
      .set('x-app-platform', 'iOS')
      .set('x-app-version', '1.4.0')
      .send(body);

    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    expect(uc.execute).toHaveBeenCalledExactlyOnceWith({
      userId: 'user-x',
      contexto: { plataforma: 'ios', versionApp: '1.4.0' },
      eventos: [
        {
          nombre: 'respuesta_te_sirvio',
          ocurridoEn: new Date('2026-12-14T15:04:05.000Z'),
          propiedades: { respuesta: 'no' },
        },
      ],
    });
  });

  it('a batch of the app events of #389 reaches the use case with each date parsed', async () => {
    const uc = ok();

    const res = await request(app(uc))
      .post('/api/eventos')
      .send({
        eventos: [
          {
            nombre: 'resumen_visto',
            ocurridoEn: '2026-12-15T10:00:00.000-03:00',
            propiedades: { conDatos: false },
          },
          {
            nombre: 'onboarding_paso',
            ocurridoEn: '2026-12-15T10:01:00.000Z',
            propiedades: { paso: 'cartola' },
          },
          {
            nombre: 'guia_banco_abierta',
            ocurridoEn: '2026-12-15T10:02:00.000Z',
            propiedades: { banco: 'Itaú', origen: 'subir_cartola' },
          },
        ],
      });

    expect(res.status).toBe(204);
    expect(uc.execute).toHaveBeenCalledExactlyOnceWith({
      userId: 'user-x',
      contexto: {},
      eventos: [
        {
          nombre: 'resumen_visto',
          ocurridoEn: new Date('2026-12-15T13:00:00.000Z'),
          propiedades: { conDatos: false },
        },
        {
          nombre: 'onboarding_paso',
          ocurridoEn: new Date('2026-12-15T10:01:00.000Z'),
          propiedades: { paso: 'cartola' },
        },
        {
          nombre: 'guia_banco_abierta',
          ocurridoEn: new Date('2026-12-15T10:02:00.000Z'),
          propiedades: { banco: 'Itaú', origen: 'subir_cartola' },
        },
      ],
    });
  });

  it('missing or invalid app headers are left out of the context, never stored as sent', async () => {
    const uc = ok();

    const res = await request(app(uc))
      .post('/api/eventos')
      .set('x-app-platform', 'windows')
      .set('x-app-version', '<script>')
      .send(body);

    expect(res.status).toBe(204);
    expect(uc.execute).toHaveBeenCalledWith(
      expect.objectContaining({ contexto: {} }),
    );
  });

  it('a body outside the schema → 400 BODY_INVALIDO, without echoing it, and nothing is stored', async () => {
    const uc = ok();
    const texto = 'mi sueldo es 1.500.000';

    const res = await request(app(uc))
      .post('/api/eventos')
      .send({
        eventos: [
          {
            ...body.eventos[0],
            propiedades: { respuesta: 'no', comentario: texto },
          },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      message: 'Cuerpo de la petición inválido.',
      code: 'BODY_INVALIDO',
    });
    expect(res.text).not.toContain(texto);
    expect(uc.execute).not.toHaveBeenCalled();
  });

  it('an unexpected failure goes to the error middleware (500), not a 204', async () => {
    const uc = { execute: vi.fn().mockRejectedValue(new Error('db down')) };

    const res = await request(app(uc)).post('/api/eventos').send(body);

    expect(res.status).toBe(500);
  });
});
