import request from 'supertest';
import { createApp } from './app';
import type { Container } from '../../composition/container';
import { buildTestEnv } from '../../../test/support/env.fixture';

/**
 * createApp — baseline security headers.
 *
 * The middleware is mounted at app level, before every route, so the headers
 * must be present on a public response that resolves, on a response rejected
 * by the api-key middleware, and on a route that does not exist.
 *
 * On a route that does not exist Express answers by itself and replaces the
 * policy with its own `default-src 'none'`, so that case only pins that part.
 * Framing stays denied there by `X-Frame-Options`.
 */
describe('createApp — security headers', () => {
  const fakeContainer = {
    shutdown: async () => {},
  } as unknown as Container;

  const esperados: Record<string, string> = {
    'x-content-type-options': 'nosniff',
    'cache-control': 'no-store',
    'x-frame-options': 'DENY',
    'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
    'referrer-policy': 'no-referrer',
    'strict-transport-security': 'max-age=31536000; includeSubDomains',
  };

  it.each([
    ['a public response that resolves', '/version', 200],
    ['a response rejected by the api-key middleware', '/api/resumen', 401],
    ['a route that does not exist', '/no-existe', 404],
  ])('sends them on %s', async (_caso, ruta, status) => {
    const app = createApp(fakeContainer, buildTestEnv());

    const res = await request(app).get(ruta);

    expect(res.status).toBe(status);
    for (const [nombre, valor] of Object.entries(esperados)) {
      if (status === 404 && nombre === 'content-security-policy') {
        expect(res.headers[nombre]).toContain("default-src 'none'");
      } else {
        expect(res.headers[nombre]).toBe(valor);
      }
    }
  });
});
