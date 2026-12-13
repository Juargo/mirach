import request from 'supertest';
import { createApp } from './app';
import { Result } from '../../shared/result';
import type { Container } from '../../composition/container';
import { buildTestEnv } from '../../../test/support/env.fixture';
import { ventanaPlanGratisDoble } from '../../../test/support/ventana-plan-gratis.double';

/**
 * Auth chain and isolation for the own-account transfer endpoints (rule 4,
 * RNF-SEC-006): every route sits behind the session middleware and only the
 * session userId reaches the use cases, never one from the request.
 */
function fakeContainer(): Container {
  return {
    validarSesion: {
      execute: vi
        .fn()
        .mockResolvedValue(Result.ok({ userId: 'user-de-sesion' })),
    },
    sugerirTraspasos: {
      execute: vi
        .fn()
        .mockResolvedValue(Result.ok({ periodo: '2026-07', sugerencias: [] })),
    },
    confirmarTraspaso: {
      execute: vi.fn().mockResolvedValue(Result.ok({ id: 'tr-1' })),
    },
    deshacerTraspaso: {
      execute: vi.fn().mockResolvedValue(Result.ok(undefined)),
    },
    descartarTraspaso: {
      execute: vi.fn().mockResolvedValue(Result.ok(undefined)),
    },
    ventanaPlanGratis: ventanaPlanGratisDoble(),
    shutdown: async () => {},
  } as unknown as Container;
}

describe('/api/traspasos — auth chain and isolation (rule 4)', () => {
  const KEY = 'k'.repeat(64);
  const testEnv = buildTestEnv({ API_KEY: KEY });
  const par = { cargoId: 'c1', abonoId: 'a1' };

  it('401 without a session on every route', async () => {
    const c = fakeContainer();
    const app = createApp(c, testEnv);
    const h = { 'x-api-key': KEY };

    expect(
      (await request(app).get('/api/traspasos/sugeridos').set(h)).status,
    ).toBe(401);
    expect(
      (await request(app).post('/api/traspasos').set(h).send(par)).status,
    ).toBe(401);
    expect(
      (await request(app).delete('/api/traspasos/tr-1').set(h)).status,
    ).toBe(401);
    expect(
      (await request(app).post('/api/traspasos/descartados').set(h).send(par))
        .status,
    ).toBe(401);
    expect(c.confirmarTraspaso.execute).not.toHaveBeenCalled();
  });

  it('the session userId flows to each use case, ignoring any userId sent by the client', async () => {
    const c = fakeContainer();
    const app = createApp(c, testEnv);
    const h = { 'x-api-key': KEY, Authorization: 'Bearer token-valido' };

    expect(
      (
        await request(app)
          .get('/api/traspasos/sugeridos?periodo=2026-07&userId=otro')
          .set(h)
      ).status,
    ).toBe(200);
    expect(c.sugerirTraspasos.execute).toHaveBeenCalledWith({
      userId: 'user-de-sesion',
      periodo: '2026-07',
    });

    expect(
      (
        await request(app)
          .post('/api/traspasos')
          .set(h)
          .send({ ...par, userId: 'otro' })
      ).status,
    ).toBe(201);
    expect(c.confirmarTraspaso.execute).toHaveBeenCalledWith({
      userId: 'user-de-sesion',
      ...par,
    });

    expect(
      (await request(app).delete('/api/traspasos/tr-1').set(h)).status,
    ).toBe(204);
    expect(c.deshacerTraspaso.execute).toHaveBeenCalledWith({
      userId: 'user-de-sesion',
      traspasoId: 'tr-1',
    });

    expect(
      (await request(app).post('/api/traspasos/descartados').set(h).send(par))
        .status,
    ).toBe(204);
    expect(c.descartarTraspaso.execute).toHaveBeenCalledWith({
      userId: 'user-de-sesion',
      ...par,
    });
  });
});
