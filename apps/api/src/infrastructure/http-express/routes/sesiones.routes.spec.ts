import express, { type Express } from 'express';
import request from 'supertest';
import { registrarSesiones } from './sesiones.routes';
import { Result } from '../../../shared/result';
import { errorMiddleware } from '../middleware/error.middleware';
import { CerrarSesionesCuentaAnonimaError } from '../../../domain/errors/cerrar-sesiones-cuenta-anonima.error';
import type { CerrarSesionesUseCase } from '../../../application/use-cases/cerrar-sesiones.use-case';

function app(cerrarSesiones: Pick<CerrarSesionesUseCase, 'execute'>): Express {
  const expressApp = express();
  expressApp.use(express.json());
  const router = express.Router();
  router.use((req, _res, next) => {
    req.userId = 'user-x';
    next();
  });
  registrarSesiones(router, {
    cerrarSesiones: cerrarSesiones as CerrarSesionesUseCase,
    cookieSecure: false,
  });
  expressApp.use('/api', router);
  expressApp.use(errorMiddleware);
  return expressApp;
}

describe('registrarSesiones — DELETE /api/sesiones (AUTH-06)', () => {
  it('204 with no body, clears the session cookie and uses the userId of the session', async () => {
    const uc = { execute: vi.fn().mockResolvedValue(Result.ok(undefined)) };

    const res = await request(app(uc)).delete('/api/sesiones');

    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toContain('md_session=;');
    expect(cookie).toContain('Max-Age=0');
    expect(uc.execute).toHaveBeenCalledWith({ userId: 'user-x' });
  });

  it('an anonymous account → 409 CUENTA_ANONIMA and the cookie stays', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(Result.fail(new CerrarSesionesCuentaAnonimaError())),
    };

    const res = await request(app(uc)).delete('/api/sesiones');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      message: new CerrarSesionesCuentaAnonimaError().message,
      code: 'CUENTA_ANONIMA',
    });
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('an unexpected failure goes to the error middleware (500), not a 204', async () => {
    const uc = { execute: vi.fn().mockRejectedValue(new Error('db down')) };

    const res = await request(app(uc)).delete('/api/sesiones');

    expect(res.status).toBe(500);
  });
});
