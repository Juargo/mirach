import type { PrismaClient } from '@prisma/client';

import type { Env } from '../config/env';
import type { IBlindIndexService } from '../application/ports/blind-index-service.port';
import type { ICryptoService } from '../application/ports/crypto-service.port';
import type { ILogger } from '../application/ports/logger.port';
import type {
  IIniciadorLoginExterno,
  IVerificadorIdentidadExterna,
} from '../application/ports/verificador-identidad-externa.port';

import { LoginConGoogleUseCase } from '../application/use-cases/login-con-google.use-case';
import { IniciarVinculacionGoogleUseCase } from '../application/use-cases/iniciar-vinculacion-google.use-case';
import { VincularGoogleUseCase } from '../application/use-cases/vincular-google.use-case';

import { OpenIdClientGoogleAdapter } from '../infrastructure/oidc/openid-client-google.adapter';
import { PrismaIdentidadGoogleRepository } from '../infrastructure/persistence/prisma-identidad-google.repository';
import { PrismaUserCredentialRepository } from '../infrastructure/persistence/prisma-user-credential.repository';
import { PrismaSessionRepository } from '../infrastructure/persistence/prisma-session.repository';
import { Sha256SessionTokenService } from '../infrastructure/http/auth/sha256-session-token.service';
import { SystemReloj } from '../infrastructure/http/auth/system-reloj';
import { IpRateLimiter } from '../infrastructure/http/auth/ip-rate-limiter';
import { Argon2PasswordHasher } from '../infrastructure/http/auth/argon2-password-hasher';
import type { IEmisorEventos } from '../application/ports/emisor-eventos.port';

/** Prefijo de claves + presupuesto del limitador compartido initiate+callback (design §6.4). */
const GOOGLE_RATE_LIMIT_KEY_PREFIX = 'google:ip:';
const GOOGLE_RATE_LIMIT_MAX_ATTEMPTS_PER_IP = 10;
const GOOGLE_RATE_LIMIT_WINDOW_MS = 15 * 60_000;

/**
 * GoogleAuthGraph — las piezas del login con Google que consume el
 * composition root (design §4.3). `iniciador` lo usa la ruta de inicio;
 * `verificador` lo usa la ruta de callback ANTES de invocar `loginConGoogle`
 * (design §5.1 — el use case nunca verifica, la ruta HTTP ya resolvió la
 * identidad externa); `googleRateLimiter` se comparte entre AMBAS rutas
 * (design §6.4 — un atacante que ya tiene un `state` válido puede reintentar
 * el callback como amplificador contra Google, así que initiate y callback
 * consumen el mismo presupuesto).
 *
 * Apply-time discovery (Slice C2): C1 solo exponía `iniciador` porque nada
 * consumía `.verificar()` todavía. `iniciador` y `verificador` son DOS
 * referencias a la MISMA instancia de `OpenIdClientGoogleAdapter` (design
 * §4.1/§4.2 — un adapter, dos roles/ISP) — separarlas acá, no fusionarlas en
 * un solo campo, es lo que permite que la ruta de inicio siga sin poder
 * invocar `.verificar()` por el tipo, y viceversa.
 */
export interface GoogleAuthGraph {
  readonly iniciador: IIniciadorLoginExterno;
  readonly verificador: IVerificadorIdentidadExterna;
  readonly loginConGoogle: LoginConGoogleUseCase;
  readonly googleRateLimiter: IpRateLimiter;
  /**
   * US-041, design §2/D-04. Vive en `GoogleAuthGraph`, NO en `PerfilGraph`
   * con un campo opcional: ambos use cases son inútiles sin Google, ambos
   * mueren con la MISMA gate (`container.googleAuth !== undefined`), y
   * ningún segundo campo opcional se introduce en ningún lado — "¿cuál
   * campo opcional chequeo?" es cómo un `404` se convierte en un `500` un
   * refactor después.
   */
  readonly iniciarVinculacion: IniciarVinculacionGoogleUseCase;
  readonly vincularGoogle: VincularGoogleUseCase;
  /**
   * US-041, design §3.4. Pass-through de la clave derivada UNA vez en
   * `container.ts` — este archivo NUNCA la deriva. Vive acá (no como campo
   * separado de `Container`) para que `app.ts` la reciba con el mismo
   * `{ ...container.googleAuth, cookieSecure, redirectUri }` spread que ya
   * usa para armar `AuthGoogleDeps`, sin un segundo punto de acceso.
   */
  readonly linkIntentKey: Buffer;
}

/**
 * crearAuthGoogle — ensambla el grafo de login con Google, o `undefined` si
 * el feature está apagado (design §4.3/§4.4 — activación por presencia,
 * AUTH-16). El *tipo* del retorno es el seam de activación: no hay ningún
 * flag booleano en el resto del código, `container.googleAuth !== undefined`
 * ES la pregunta "¿está prendido?".
 *
 * Mirror EXACTO de `crear-auth.ts`: `reloj`/`tokens`/`sessions` se
 * construyen ACÁ, internamente — son colaboradores stateless y baratos de
 * construir, no hay razón para exponerlos en la firma ni para reutilizar
 * las instancias de `crearAuth` (KISS). `blindIndex` es la ÚNICA excepción:
 * se recibe ya construido porque DEBE ser la MISMA instancia que
 * `container.ts` deriva una sola vez de `env.ENCRYPTION_KEY` — una segunda
 * derivación HKDF produciría un índice distinto y rompería todo link por
 * email en silencio (design §5.5, 4R carry-forward).
 *
 * ADR-033 slice A: `logger` es una segunda excepción a "todo se construye
 * acá" — misma instancia única del composition root que `crearAuth` recibe,
 * propagada a `LoginConGoogleUseCase` para el debug step logging.
 *
 * US-041 (design §2/D-04, §3.4): `crypto` es una TERCERA excepción — recibida
 * porque debe ser la MISMA instancia que el resto del composition root, para
 * construir `PrismaUserCredentialRepository` (verificación de password en
 * `IniciarVinculacionGoogleUseCase`). `linkIntentKey` es la CUARTA: derivada
 * UNA vez en `container.ts` (`deriveLinkIntentKey`), nunca acá — este
 * archivo NUNCA llama `deriveBlindIndexKey`/`deriveLinkIntentKey` ni
 * instancia `AesGcmCryptoService`/`HmacBlindIndexService` (mismo hazard que
 * el incidente de producción de 2026-08-02, GUARD non-negotiable).
 * `linkIntentKey` no se CONSUME dentro de este helper (ni firma ni verifica
 * nada acá — eso es responsabilidad de la ruta HTTP, D-01) — solo pasa a
 * través del `GoogleAuthGraph` retornado, para que `app.ts` lo reciba junto
 * con el resto de las dependencias de `AuthGoogleDeps`/`perfil-google.routes`.
 */
export function crearAuthGoogle(
  prisma: PrismaClient,
  env: Pick<
    Env,
    | 'GOOGLE_CLIENT_ID'
    | 'GOOGLE_CLIENT_SECRET'
    | 'GOOGLE_REDIRECT_URI'
    | 'CONSENTS_REQUIRED'
  >,
  crypto: ICryptoService,
  blindIndex: IBlindIndexService,
  linkIntentKey: Buffer,
  logger: ILogger,
  emisor: IEmisorEventos,
): GoogleAuthGraph | undefined {
  if (
    env.GOOGLE_CLIENT_ID === undefined ||
    env.GOOGLE_CLIENT_SECRET === undefined
  ) {
    return undefined;
  }

  // env.ts garantiza (superRefine, ADR-029) que si las credenciales están
  // presentes, GOOGLE_REDIRECT_URI también lo está (default local en
  // development/test, obligatoria en producción) — nunca undefined acá.
  const redirectUri = env.GOOGLE_REDIRECT_URI!;

  const reloj = new SystemReloj();
  const tokens = new Sha256SessionTokenService();
  const sessions = new PrismaSessionRepository(prisma);
  const hasher = new Argon2PasswordHasher();
  const creds = new PrismaUserCredentialRepository(prisma, crypto, blindIndex);

  const adapter = new OpenIdClientGoogleAdapter(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    redirectUri,
  );
  const identidades = new PrismaIdentidadGoogleRepository(
    prisma,
    blindIndex,
    crypto,
  );

  return {
    iniciador: adapter,
    verificador: adapter,
    loginConGoogle: new LoginConGoogleUseCase(
      identidades,
      sessions,
      tokens,
      reloj,
      logger,
      emisor,
      env.CONSENTS_REQUIRED,
    ),
    googleRateLimiter: new IpRateLimiter(
      GOOGLE_RATE_LIMIT_KEY_PREFIX,
      GOOGLE_RATE_LIMIT_MAX_ATTEMPTS_PER_IP,
      GOOGLE_RATE_LIMIT_WINDOW_MS,
    ),
    iniciarVinculacion: new IniciarVinculacionGoogleUseCase(
      creds,
      identidades,
      adapter,
      hasher,
      logger,
    ),
    vincularGoogle: new VincularGoogleUseCase(identidades, logger),
    linkIntentKey,
  };
}
