import express, { type Express } from 'express';
import type { Container } from '../../composition/container';
import type { Env } from '../../config/env';
import { errorMiddleware } from './middleware/error.middleware';
import { createApiKeyMiddleware } from './middleware/api-key.middleware';
import { createSecurityHeadersMiddleware } from './middleware/security-headers.middleware';
import { createCorsMiddleware } from './middleware/cors.middleware';
import { createRequestLoggerMiddleware } from './middleware/request-logger.middleware';
import { sessionMiddleware } from './middleware/session.middleware';
import { createPinoLogger } from '../logging/pino-logger';
import { registrarResumen } from './routes/resumen.routes';
import { registrarLecturaMes } from './routes/lectura-mes.routes';
import {
  registrarBuckets,
  registrarBucketDetalleMes,
} from './routes/buckets.routes';
import { registrarIngresosMes } from './routes/ingresos.routes';
import { registrarPeriodos } from './routes/periodos.routes';
import { registrarPlan } from './routes/plan.routes';
import { crearExigirPlus } from './routes/exigir-plus';
import { crearExigirMesVisible } from './routes/exigir-mes-visible';
import {
  registrarWebhookRevenueCat,
  registrarWebhookRevenueCatDeshabilitado,
} from './routes/webhooks-revenuecat.routes';
import {
  registrarMovimientos,
  registrarExportarMovimientos,
  registrarMovimientoManual,
  registrarEliminarMovimientoManual,
} from './routes/movimientos.routes';
import {
  registrarTransacciones,
  registrarReevaluarCategorias,
  registrarMarcarIgnorado,
} from './routes/transacciones.routes';
import { registrarTraspasos } from './routes/traspasos.routes';
import { registrarIngestas } from './routes/ingesta.routes';
import { registrarAuthPublic, registrarAuthMe } from './routes/auth.routes';
import {
  registrarAuthGoogle,
  registrarAuthGoogleDeshabilitado,
} from './routes/auth-google.routes';
import {
  registrarAuthGoogleToken,
  registrarAuthGoogleTokenDeshabilitado,
} from './routes/auth-google-token.routes';
import {
  registrarAuthAppleToken,
  registrarAuthAppleTokenDeshabilitado,
} from './routes/auth-apple-token.routes';
import { registrarAuthCapabilities } from './routes/auth-capabilities.routes';
import { registrarAuthAnonimo } from './routes/auth-anonimo.routes';
import { registrarCuentaVincular } from './routes/cuenta-vincular.routes';
import { registrarCuentaFusionar } from './routes/cuenta-fusionar.routes';
import { registrarVersion } from './routes/version.routes';
import { registrarConfig } from './routes/config.routes';
import { registrarCategorias } from './routes/categorias.routes';
import { registrarPatrones } from './routes/patrones.routes';
import { registrarCuenta } from './routes/cuenta.routes';
import { registrarSesiones } from './routes/sesiones.routes';
import { registrarPerfil } from './routes/perfil.routes';
import { registrarPerfilPresupuesto } from './routes/perfil-presupuesto.routes';
import { registrarConsentimientos } from './routes/consentimientos.routes';
import { registrarEventos } from './routes/eventos.routes';
import {
  registrarPerfilGoogleVincular,
  registrarPerfilGoogleVincularDeshabilitado,
  registrarPerfilGoogleDesvincular,
} from './routes/perfil-google.routes';

/**
 * createApp — ensambla la app Express SIN escuchar en un puerto (ADR-028/029).
 *
 * Separar el armado del `listen()` permite que los tests la ejerzan con
 * supertest de forma hermética. El bootstrap (server.ts) es quien escucha.
 *
 * ADR-029: recibe `env` inyectado (ya validado por `loadEnv()` en server.ts).
 * `createApiKeyMiddleware(env.API_KEY)` se llama UNA VEZ acá — no hay más
 * lectura de `process.env.API_KEY` por request. `cookieSecure` se deriva acá
 * también, una única vez, y fluye a `registrarAuthPublic` vía `AuthPublicDeps`.
 *
 * Estructura de auth/rutas:
 *   1. express.json()
 *   2. health `GET /` público (fuera de /api → sin auth)
 *   3. `createApiKeyMiddleware(env.API_KEY)` para TODO `/api` (fail-closed).
 *   4. router session-public (`/auth/login|logout`): api-key SÍ, sesión NO
 *      — el equivalente Express de `@PublicSession()`. Va ANTES del protegido
 *      para que el session middleware no lo intercepte.
 *   5. router protegido (`sessionMiddleware` → routers de datos + `/auth/me`).
 *   6. errorMiddleware (SIEMPRE último, 4 args).
 */
export function createApp(container: Container, env: Env): Express {
  const app = express();

  // No anunciar el stack. Express manda `X-Powered-By: Express` en TODA
  // respuesta, incluidas las de error. No es una vulnerabilidad por sí sola,
  // pero es reconocimiento gratis: le dice a un atacante qué atacar y con qué
  // CVEs empezar, antes de que pruebe nada. Lo reportó el DAST de ADR-021
  // (ZAP 10037) en 12 rutas. Contrato cubierto por `app.x-powered-by.spec.ts`.
  app.disable('x-powered-by');

  // Baseline security headers on every response, errors included. First, so
  // no later middleware can answer without them.
  app.use(createSecurityHeadersMiddleware());

  // Trust proxy (1 hop) — MoneyDiary's API sits behind exactly one reverse
  // proxy (Render: api.moneydiary.cl CNAME → Render, sin Cloudflare/multi-
  // proxy delante — ver CLAUDE.md). Sin esto, Express ignora
  // `X-Forwarded-For` y `request.ip` resuelve a la IP del proxy, no del
  // cliente real — rompiendo TODOS los rate limiters por IP (`login:ip:`,
  // `google:ip:`), que colapsan hacia un bucket compartido.
  // Debe ir temprano, antes de cualquier middleware que lea `req.ip`.
  app.set('trust proxy', 1);

  // CORS por allowlist (ADR-029) — global y ANTES de la api-key: el preflight
  // OPTIONS del navegador viaja sin credenciales y debe resolverse acá, no
  // chocar con el 401 de la api-key. Habilita el `GET /version` cross-origin
  // que consume el web; el resto de `/api/*` sigue yendo por el proxy
  // same-origin (sin header Origin → este middleware no agrega nada).
  app.use(createCorsMiddleware(env.CORS_ALLOWED_ORIGINS));

  // Request logging (ADR-033 slice 2) — una línea NDJSON por request, ANTES
  // de cualquier middleware de negocio para que capture incluso 400s de
  // parseo/validación tempranos. Instancia propia (no `container.logger`,
  // ver Container docstring) para que `createApp` siga siendo ejercitable
  // con un `Container` doble mínimo en tests — misma redacción (ADR-013,
  // `SENSITIVE_REDACT_PATHS`) que el resto de la app vía `createPinoLogger`.
  const requestLogger = createPinoLogger({
    pretty: env.NODE_ENV === 'development',
  });
  app.use(createRequestLoggerMiddleware(requestLogger.raw));

  app.use(express.json());

  // Health público — sin API key. Lo usa Render. Preserva el contrato actual.
  app.get('/', (_req, res) => {
    res.status(200).send('Hello World!');
  });

  // Versión del build desplegado — público (fuera de /api), sin API key.
  registrarVersion(app);

  // RevenueCat webhook (ADR-012 §1): RevenueCat cannot send the `x-api-key`,
  // so its router is mounted BEFORE the api-key middleware. Its credential is
  // its own secret. Always mounted: without the secret it answers 404 instead
  // of falling through to the 401 of the api-key.
  const webhooksApi = express.Router();
  if (container.webhookRevenueCat !== undefined) {
    registrarWebhookRevenueCat(webhooksApi, container.webhookRevenueCat);
  } else {
    registrarWebhookRevenueCatDeshabilitado(webhooksApi);
  }
  app.use('/api', webhooksApi);

  // API key para todo /api (health, en '/', queda fuera).
  app.use('/api', createApiKeyMiddleware(env.API_KEY));

  // Secure de la cookie de sesión (ADR-029, mirrors la extinta shouldBeSecure()):
  // producción SIEMPRE segura; fuera de prod, sigue el flag explícito de env.
  const cookieSecure = env.NODE_ENV === 'production' || env.COOKIE_SECURE;

  // Rutas session-public: api-key ya aplicado, sin sesión.
  const authPublicApi = express.Router();
  registrarAuthPublic(authPublicApi, {
    login: container.login,
    logout: container.logout,
    loginRateLimiter: container.loginRateLimiter,
    cookieSecure,
  });
  // Capability discovery (AC-10, design §8/D7) — ALWAYS mounted regardless
  // of activation state, a diferencia de las rutas de Google mismas. Reporta
  // dos flags independientes (web + mobile, AUTH-16/AUTH-22).
  registrarAuthCapabilities(authPublicApi, {
    googleAuth: container.googleAuth,
    googleAuthMobile: container.googleAuthMobile,
    appleAuth: container.appleAuth,
    passwordLoginEnabled: env.REVIEW_LOGIN_EMAIL !== undefined,
  });
  // Remote app configuration (ADR-005 §4.5): api-key only, no session, so an
  // outdated app can learn it must update before anything else.
  registrarConfig(authPublicApi, container.obtenerConfiguracionApp);
  // Alta de cuenta anónima (ADR-013): api-key only, sin sesión previa.
  registrarAuthAnonimo(authPublicApi, {
    crearCuentaAnonima: container.crearCuentaAnonima,
    altaRateLimiter: container.altaAnonimaRateLimiter,
  });
  app.use('/api', authPublicApi);

  // Login con Google (AUTH-16, design §4.4): SIEMPRE se monta un router acá
  // — nunca "no montar nada". Un `/api/auth/google` sin ningún router
  // montado cae en `protectedApi` de abajo, que monta `sessionMiddleware`
  // sin path (`router.use(mw)` corre para TODA request llegada al router) y
  // respondería 401, no el 404 que exige AUTH-16.
  //
  // Slice C2 (este slice): la rama real. `container.googleAuth !== undefined`
  // es el ÚNICO seam de activación — el tipo del campo, no un flag booleano
  // separado (design §4.3). `env.GOOGLE_REDIRECT_URI` se pasa acá, no
  // derivado de la request (design §7).
  const authGoogleApi = express.Router();
  if (container.googleAuth !== undefined) {
    registrarAuthGoogle(authGoogleApi, {
      ...container.googleAuth,
      cookieSecure,
      // `!` is safe here: env.ts guarantees GOOGLE_REDIRECT_URI is present
      // whenever GOOGLE_CLIENT_ID/SECRET are set (required in production,
      // defaulted to localhost in development/test — see
      // `withGoogleRedirectUriDefault`/`refineGoogleAuthEnv` in config/env.ts).
      redirectUri: env.GOOGLE_REDIRECT_URI!,
    });
  } else {
    registrarAuthGoogleDeshabilitado(authGoogleApi);
  }
  app.use('/api', authGoogleApi);

  // Login con Google mobile nativo (AUTH-19..24, ADR-035 M1, design §6.1):
  // router SEPARADO de authGoogleApi (no una rama adentro) — los dos gates
  // son independientes por decisión Q2 (AUTH-22): web puede estar prendido
  // con mobile apagado, y viceversa. `container.googleAuthMobile !==
  // undefined` es el ÚNICO seam de activación, mismo patrón que arriba.
  const authGoogleTokenApi = express.Router();
  if (container.googleAuthMobile !== undefined) {
    registrarAuthGoogleToken(authGoogleTokenApi, container.googleAuthMobile);
  } else {
    registrarAuthGoogleTokenDeshabilitado(authGoogleTokenApi);
  }
  app.use('/api', authGoogleTokenApi);

  // Login con Apple (identity token nativo): router SEPARADO, gate propio
  // (`container.appleAuth !== undefined`, APPLE_BUNDLE_ID) independiente de
  // Google. Siempre se monta algo: sin el stub 404 la ruta caería en
  // `protectedApi` y respondería 401.
  const authAppleTokenApi = express.Router();
  if (container.appleAuth !== undefined) {
    registrarAuthAppleToken(authAppleTokenApi, container.appleAuth);
  } else {
    registrarAuthAppleTokenDeshabilitado(authAppleTokenApi);
  }
  app.use('/api', authAppleTokenApi);

  // Rutas protegidas: exigen sesión válida (además de la api-key global).
  const protectedApi = express.Router();
  protectedApi.use(sessionMiddleware(container.validarSesion));
  // S14: the free plan window. The checks come before the handlers, so a
  // month hidden from the free plan is answered before anything is read.
  const exigirMesVisible = crearExigirMesVisible(container.ventanaPlanGratis);
  protectedApi.get(
    [
      '/resumen',
      '/resumen/lectura',
      '/resumen/semaforo',
      '/buckets/:bucket',
      '/buckets/:bucket/detalle',
      '/movimientos',
      '/ingresos/mes',
      '/transacciones/:id/parecidos',
      '/traspasos/sugeridos',
    ],
    exigirMesVisible.periodoEnQuery,
  );
  protectedApi.patch(
    '/transacciones/:id/categoria',
    exigirMesVisible.periodoEnAplicarAParecidos,
  );
  protectedApi.post('/movimientos', exigirMesVisible.fechaEnBody);
  registrarResumen(
    protectedApi,
    container.calcularResumenMes,
    container.calcularResumenAnual,
    container.obtenerSemaforoDetalle,
  );
  registrarLecturaMes(protectedApi, container.obtenerLecturaMes);
  registrarBuckets(protectedApi, container.obtenerDetalleBucket);
  registrarBucketDetalleMes(protectedApi, container.obtenerDetalleBucketMes);
  registrarIngresosMes(protectedApi, container.obtenerIngresosMes);
  registrarPeriodos(protectedApi, container.listarPeriodosConDatos);
  // Before any `/movimientos/:id` route, so `exportar` is never read as an id.
  registrarExportarMovimientos(protectedApi, container.exportarMovimientos);
  registrarMovimientos(protectedApi, container.obtenerMovimientosMes);
  registrarMovimientoManual(protectedApi, container.registrarMovimientoManual);
  registrarEliminarMovimientoManual(
    protectedApi,
    container.eliminarMovimientoManual,
  );
  registrarTransacciones(
    protectedApi,
    container.reclasificarTransaccion,
    container.catalogo,
  );
  registrarReevaluarCategorias(protectedApi, container.reevaluarCategorias);
  registrarMarcarIgnorado(protectedApi, container.marcarMovimientoIgnorado);
  registrarTraspasos(protectedApi, {
    sugerir: container.sugerirTraspasos,
    confirmar: container.confirmarTraspaso,
    deshacer: container.deshacerTraspaso,
    descartar: container.descartarTraspaso,
  });
  registrarIngestas(protectedApi, {
    eliminarIngesta: container.eliminarIngesta,
    listarIngestas: container.listarIngestas,
    obtenerIngesta: container.obtenerIngesta,
    previewIngesta: container.previewIngesta,
    commitIngesta: container.commitIngesta,
    verificarConsentimientoCartolas: container.verificarConsentimientoCartolas,
  });
  registrarAuthMe(protectedApi, container.obtenerIdentidad);
  // CLA-09: creating, editing and deleting categories and patterns is Plus.
  // Reclassifying a movement, above, is not: it never goes through this gate.
  const exigirPlus = crearExigirPlus(container.verificarPlus);
  registrarCategorias(protectedApi, container.catalogo, exigirPlus);
  registrarPatrones(protectedApi, container.catalogo, exigirPlus);
  registrarPerfil(protectedApi, container.perfil);
  registrarPerfilPresupuesto(protectedApi, container.perfilPresupuesto);
  registrarConsentimientos(protectedApi, container.consentimientos);
  registrarEventos(protectedApi, container.eventos);
  registrarPlan(protectedApi, container.obtenerPlan);
  registrarCuenta(protectedApi, {
    eliminarCuenta: container.eliminarCuenta,
    cookieSecure,
  });
  // AUTH-06: cerrar sesión en todos los dispositivos (ADR-006 §7).
  registrarSesiones(protectedApi, {
    cerrarSesiones: container.cerrarSesiones,
    cookieSecure,
  });
  // Vinculación de una cuenta anónima con Apple o Google (ADR-013). Cada
  // proveedor responde 404 si su login nativo no está configurado.
  registrarCuentaVincular(protectedApi, {
    vincularIdentidad: container.vincularIdentidad,
    vincularRateLimiter: container.vincularRateLimiter,
    apple: container.appleAuth,
    google: container.googleAuthMobile,
  });
  // Fusión de una cuenta anónima en la de la sesión (ADR-014). Siempre activa.
  registrarCuentaFusionar(protectedApi, {
    fusionarCuenta: container.fusionarCuenta,
    fusionarRateLimiter: container.fusionarRateLimiter,
  });
  // Vinculación explícita de Google (US-041, design §1/Q2b, binding item
  // #4): MISMO gate `container.googleAuth !== undefined` que
  // `registrarAuthGoogle`/`registrarAuthGoogleDeshabilitado` arriba —
  // montar la ruta real sin condición produciría un `TypeError` → `500` en
  // cualquier entorno sin `GOOGLE_CLIENT_ID` (incluyendo el propio entorno
  // de test de la API). El unlink (PR #3) se monta SIEMPRE, sin este gate.
  if (container.googleAuth !== undefined) {
    registrarPerfilGoogleVincular(protectedApi, {
      iniciarVinculacion: container.googleAuth.iniciarVinculacion,
      linkIntentKey: container.googleAuth.linkIntentKey,
      cookieSecure,
    });
  } else {
    registrarPerfilGoogleVincularDeshabilitado(protectedApi);
  }
  // Desvinculación (PR #3, task 3.9, design §1/Q2b): montada SIEMPRE, sin
  // el gate de arriba — limpiar googleSub no necesita cliente OIDC.
  registrarPerfilGoogleDesvincular(protectedApi, container.perfil);
  app.use('/api', protectedApi);

  app.use(errorMiddleware);

  return app;
}
