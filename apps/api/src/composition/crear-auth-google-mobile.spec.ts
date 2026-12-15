import { Prisma, type PrismaClient } from '@prisma/client';
import {
  audienciasGoogleMobile,
  crearAuthGoogleMobile,
} from './crear-auth-google-mobile';
import { crearAuthGoogle } from './crear-auth-google';
import { buildTestEnv } from '../../test/support/env.fixture';
import type { IBlindIndexService } from '../application/ports/blind-index-service.port';
import type { ICryptoService } from '../application/ports/crypto-service.port';
import { NoOpLogger } from '../../test/support/logger.double';
import { EmisorEventosEnMemoria } from '../../test/support/emisor-eventos.double';

function fakePrisma(
  findUniqueImpl: (args: unknown) => unknown = () => null,
): PrismaClient {
  return {
    user: { findUnique: vi.fn(findUniqueImpl) },
    // ADR-041: el flujo sin match ahora intenta crear la cuenta — este fake
    // resuelve esa rama como carrera de creación perdida (P2002), el terminal
    // más corto que no exige stubbear el tx completo de user+catálogo.
    $transaction: vi.fn().mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    ),
  } as unknown as PrismaClient;
}

const VALID_ANDROID_CLIENT_ID = '123-abc.apps.googleusercontent.com';

function makeCryptoDouble(): ICryptoService {
  return { encrypt: (v: string) => v, decrypt: (v: string) => v };
}

/**
 * crearAuthGoogleMobile(prisma, env, blindIndex, ..., emisor) — design §7.
 *
 * Mirror de `crearAuthGoogle`: activación por presencia de
 * `GOOGLE_CLIENT_ID_ANDROID` (AUTH-22), gate TOTALMENTE independiente del par
 * web, misma disciplina de reutilizar (nunca re-derivar) la instancia de
 * `blindIndex`, y una SEGUNDA instancia independiente de
 * `LoginConGoogleUseCase` (no compartida con `crearAuthGoogle`'s — los dos
 * gates son independientes, compartir acoplaría lo que debe poder apagarse
 * por separado).
 */
describe('crearAuthGoogleMobile (design §7)', () => {
  it('retorna undefined cuando GOOGLE_CLIENT_ID_ANDROID está ausente (feature apagada por defecto)', () => {
    const env = buildTestEnv({ GOOGLE_CLIENT_ID_ANDROID: undefined });
    const blindIndex: IBlindIndexService = { compute: vi.fn() };

    const graph = crearAuthGoogleMobile(
      fakePrisma(),
      env,
      blindIndex,
      makeCryptoDouble(),
      new NoOpLogger(),
      new EmisorEventosEnMemoria(),
    );

    expect(graph).toBeUndefined();
  });

  it('CONSENTS_REQUIRED llega al caso de uso: un alta sin términos no crea la cuenta (#112)', async () => {
    const graph = crearAuthGoogleMobile(
      fakePrisma(),
      buildTestEnv({
        GOOGLE_CLIENT_ID_ANDROID: VALID_ANDROID_CLIENT_ID,
        CONSENTS_REQUIRED: true,
      }),
      { compute: vi.fn().mockReturnValue('blind') },
      makeCryptoDouble(),
      new NoOpLogger(),
      new EmisorEventosEnMemoria(),
    );

    const result = await graph!.loginConGoogle.execute({
      sub: 'google-sub',
      email: 'ana@example.com',
      emailVerificado: true,
    });

    expect(result.getError().motivo).toBe('terminos-no-aceptados');
  });

  it('retorna un GoogleAuthMobileGraph (verificadorIdToken, loginConGoogle, googleTokenRateLimiter) cuando GOOGLE_CLIENT_ID_ANDROID está presente', () => {
    const env = buildTestEnv({
      GOOGLE_CLIENT_ID_ANDROID: VALID_ANDROID_CLIENT_ID,
    });
    const blindIndex: IBlindIndexService = { compute: vi.fn() };

    const graph = crearAuthGoogleMobile(
      fakePrisma(),
      env,
      blindIndex,
      makeCryptoDouble(),
      new NoOpLogger(),
      new EmisorEventosEnMemoria(),
    );

    expect(graph).toBeDefined();
    expect(graph!.verificadorIdToken).toBeDefined();
    expect(typeof graph!.verificadorIdToken.verificarIdToken).toBe('function');
    expect(graph!.loginConGoogle).toBeDefined();
    expect(graph!.googleTokenRateLimiter).toBeDefined();
    expect(typeof graph!.googleTokenRateLimiter.isBlocked).toBe('function');
  });

  it('usa la MISMA instancia de blindIndex recibida — nunca una re-derivación (mismo invariante que crearAuthGoogle, design §5.5)', async () => {
    const env = buildTestEnv({
      GOOGLE_CLIENT_ID_ANDROID: VALID_ANDROID_CLIENT_ID,
    });
    const computeSpy = vi.fn().mockReturnValue('blind-index-de-esta-instancia');
    const blindIndex: IBlindIndexService = { compute: computeSpy };

    const graph = crearAuthGoogleMobile(
      fakePrisma(),
      env,
      blindIndex,
      makeCryptoDouble(),
      new NoOpLogger(),
      new EmisorEventosEnMemoria(),
    );

    await graph!.loginConGoogle.execute({
      sub: 'google-sub-inexistente',
      email: 'nadie@ejemplo.cl',
      emailVerificado: true,
    });

    expect(computeSpy).toHaveBeenCalledWith('nadie@ejemplo.cl');
  });

  it('construye una SEGUNDA instancia de LoginConGoogleUseCase, independiente de crearAuthGoogle (los dos gates no comparten estado)', () => {
    const envMobile = buildTestEnv({
      GOOGLE_CLIENT_ID_ANDROID: VALID_ANDROID_CLIENT_ID,
    });
    const envWeb = buildTestEnv({
      GOOGLE_CLIENT_ID: 'client-id-web',
      GOOGLE_CLIENT_SECRET: 'client-secret-web',
      GOOGLE_REDIRECT_URI: 'http://localhost:5173/api/auth/google/callback',
    });
    const blindIndex: IBlindIndexService = { compute: vi.fn() };

    const mobileGraph = crearAuthGoogleMobile(
      fakePrisma(),
      envMobile,
      blindIndex,
      makeCryptoDouble(),
      new NoOpLogger(),
      new EmisorEventosEnMemoria(),
    );
    const webGraph = crearAuthGoogle(
      fakePrisma(),
      envWeb,
      { encrypt: (v) => v, decrypt: (v) => v },
      blindIndex,
      Buffer.alloc(32, 2),
      new NoOpLogger(),
      new EmisorEventosEnMemoria(),
    );

    expect(mobileGraph!.loginConGoogle).not.toBe(webGraph!.loginConGoogle);
  });
});

describe('audienciasGoogleMobile — audiencias aceptadas por el verificador mobile', () => {
  const IOS = '456-def.apps.googleusercontent.com';

  it('solo Android → [android]', () => {
    expect(
      audienciasGoogleMobile({
        GOOGLE_CLIENT_ID_ANDROID: VALID_ANDROID_CLIENT_ID,
        GOOGLE_CLIENT_ID_IOS: undefined,
      }),
    ).toEqual([VALID_ANDROID_CLIENT_ID]);
  });

  it('solo iOS → [ios]', () => {
    expect(
      audienciasGoogleMobile({
        GOOGLE_CLIENT_ID_ANDROID: undefined,
        GOOGLE_CLIENT_ID_IOS: IOS,
      }),
    ).toEqual([IOS]);
  });

  it('ambos → los dos, y ninguno vacío', () => {
    expect(
      audienciasGoogleMobile({
        GOOGLE_CLIENT_ID_ANDROID: VALID_ANDROID_CLIENT_ID,
        GOOGLE_CLIENT_ID_IOS: IOS,
      }),
    ).toEqual([VALID_ANDROID_CLIENT_ID, IOS]);
  });

  it('ninguno → lista vacía (la feature queda apagada)', () => {
    expect(
      audienciasGoogleMobile({
        GOOGLE_CLIENT_ID_ANDROID: undefined,
        GOOGLE_CLIENT_ID_IOS: undefined,
      }),
    ).toEqual([]);
  });
});

describe('crearAuthGoogleMobile — solo iOS configurado', () => {
  it('retorna el grafo (feature prendida) con solo GOOGLE_CLIENT_ID_IOS', () => {
    const env = buildTestEnv({
      GOOGLE_CLIENT_ID_ANDROID: undefined,
      GOOGLE_CLIENT_ID_IOS: '456-def.apps.googleusercontent.com',
    });

    const graph = crearAuthGoogleMobile(
      fakePrisma(),
      env,
      { compute: vi.fn() },
      makeCryptoDouble(),
      new NoOpLogger(),
      new EmisorEventosEnMemoria(),
    );

    expect(graph).toBeDefined();
  });

  it('retorna undefined sin ningún client ID mobile', () => {
    const env = buildTestEnv({
      GOOGLE_CLIENT_ID_ANDROID: undefined,
      GOOGLE_CLIENT_ID_IOS: undefined,
    });

    expect(
      crearAuthGoogleMobile(
        fakePrisma(),
        env,
        { compute: vi.fn() },
        makeCryptoDouble(),
        new NoOpLogger(),
        new EmisorEventosEnMemoria(),
      ),
    ).toBeUndefined();
  });
});
