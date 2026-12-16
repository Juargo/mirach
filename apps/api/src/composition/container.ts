import type { PrismaClient } from '@prisma/client';
import type { Env } from '../config/env';
import type { PinoLogger } from '../infrastructure/logging/pino-logger';
import { createPrismaClient } from '../infrastructure/persistence/create-prisma-client';
import { PrismaPerfilPresupuestoRepository } from '../infrastructure/persistence/prisma-perfil-presupuesto.repository';
import { ValidarSesionUseCase } from '../application/use-cases/validar-sesion.use-case';
import { LoginUseCase } from '../application/use-cases/login.use-case';
import { LogoutUseCase } from '../application/use-cases/logout.use-case';
import type { CerrarSesionesUseCase } from '../application/use-cases/cerrar-sesiones.use-case';
import { ObtenerIdentidadUseCase } from '../application/use-cases/obtener-identidad.use-case';
import { ObtenerConfiguracionAppUseCase } from '../application/use-cases/obtener-configuracion-app.use-case';
import { ObtenerPlanUseCase } from '../application/use-cases/obtener-plan.use-case';
import { VerificarPlusUseCase } from '../application/use-cases/verificar-plus.use-case';
import { LimiteBancosPlanGratis } from '../application/services/limite-bancos-plan-gratis';
import { PrismaBancosImportadosReader } from '../infrastructure/persistence/prisma-bancos-importados.reader';
import { PrismaExclusionPorUsuario } from '../infrastructure/persistence/prisma-exclusion-por-usuario';
import { VentanaPlanGratis } from '../application/use-cases/ventana-plan-gratis';
import { DIAS_AVISO_FIN_PRUEBA } from '../domain/value-objects/plan';
import { ProcesarEventoSuscripcionUseCase } from '../application/use-cases/procesar-evento-suscripcion.use-case';
import { PrismaDerechosPlusWriter } from '../infrastructure/persistence/prisma-derechos-plus.writer';
import type { WebhookRevenueCatGraph } from '../infrastructure/http-express/routes/webhooks-revenuecat.routes';
import { PrismaPlanReader } from '../infrastructure/persistence/prisma-plan.reader';
import { SystemReloj } from '../infrastructure/http/auth/system-reloj';
import { VersionApp } from '../domain/value-objects/version-app';
import { CalcularResumenMesUseCase } from '../application/use-cases/calcular-resumen-mes.use-case';
import { ObtenerLecturaMesUseCase } from '../application/use-cases/obtener-lectura-mes.use-case';
import { CalcularResumenAnualUseCase } from '../application/use-cases/calcular-resumen-anual.use-case';
import { ObtenerSemaforoDetalleUseCase } from '../application/use-cases/obtener-semaforo-detalle.use-case';
import { ObtenerDetalleBucketUseCase } from '../application/use-cases/obtener-detalle-bucket.use-case';
import { ObtenerDetalleBucketMesUseCase } from '../application/use-cases/obtener-detalle-bucket-mes.use-case';
import { ObtenerIngresosMesUseCase } from '../application/use-cases/obtener-ingresos-mes.use-case';
import { ListarPeriodosConDatosUseCase } from '../application/use-cases/listar-periodos-con-datos.use-case';
import { ObtenerMovimientosMesUseCase } from '../application/use-cases/obtener-movimientos-mes.use-case';
import { ReclasificarTransaccionUseCase } from '../application/use-cases/reclasificar-transaccion.use-case';
import { ReevaluarCategoriasUseCase } from '../application/use-cases/reevaluar-categorias.use-case';
import { CategorizarTransaccionUseCase } from '../application/use-cases/categorizar-transaccion.use-case';
import { EliminarIngestaUseCase } from '../application/use-cases/eliminar-ingesta.use-case';
import { EliminarCuentaUseCase } from '../application/use-cases/eliminar-cuenta.use-case';
import { EliminarMovimientoManualUseCase } from '../application/use-cases/eliminar-movimiento-manual.use-case';
import { ListarIngestasUseCase } from '../application/use-cases/listar-ingestas.use-case';
import { ObtenerIngestaUseCase } from '../application/use-cases/obtener-ingesta.use-case';
import { LoginRateLimiter } from '../infrastructure/http/auth/login-rate-limiter';
import { crearAuth } from './crear-auth';
import { crearAuthGoogle, type GoogleAuthGraph } from './crear-auth-google';
import {
  crearAuthGoogleMobile,
  type GoogleAuthMobileGraph,
} from './crear-auth-google-mobile';
import { crearAuthApple, type AppleAuthGraph } from './crear-auth-apple';
import {
  crearCuentaAnonima,
  type CuentaAnonimaGraph,
} from './crear-cuenta-anonima';
import type { ConsentimientosGraph } from '../infrastructure/http-express/routes/consentimientos.routes';
import { PrismaConsentimientoRepository } from '../infrastructure/persistence/prisma-consentimiento.repository';
import { PrismaEventoProductoRepository } from '../infrastructure/persistence/prisma-evento-producto.repository';
import { RegistrarEventosProductoUseCase } from '../application/use-cases/registrar-eventos-producto.use-case';
import type { EventosGraph } from '../infrastructure/http-express/routes/eventos.routes';
import {
  AceptarConsentimientoUseCase,
  ListarConsentimientosUseCase,
  RevocarConsentimientoUseCase,
  VerificarConsentimientoCartolasUseCase,
} from '../application/use-cases/consentimientos.use-case';
import { TareasEnSegundoPlano } from '../infrastructure/jobs/tareas-en-segundo-plano';
import { TareaPeriodica } from '../infrastructure/jobs/tarea-periodica';
import { PurgarEventosVencidosUseCase } from '../application/use-cases/purgar-eventos-vencidos.use-case';
import { crearClienteAppleAuth } from './crear-cliente-apple-auth';
import { crearPreviewIngesta } from './crear-preview-ingesta';
import { crearCommitIngesta } from './crear-commit-ingesta';
import { crearRegistrarMovimientoManual } from './crear-registrar-movimiento-manual';
import { crearCatalogo, type CatalogoGraph } from './crear-catalogo';
import { crearPerfil, type PerfilGraph } from './crear-perfil';
import type { PerfilPresupuestoGraph } from '../infrastructure/http-express/routes/perfil-presupuesto.routes';
import {
  ActualizarPerfilPresupuestoUseCase,
  ObtenerPerfilPresupuestoUseCase,
} from '../application/use-cases/perfil-presupuesto.use-case';
import { PreviewIngestaUseCase } from '../application/use-cases/preview-ingesta.use-case';
import { CommitIngestaUseCase } from '../application/use-cases/commit-ingesta.use-case';
import { RegistrarMovimientoManualUseCase } from '../application/use-cases/registrar-movimiento-manual.use-case';
import { PrismaResumenMesRepository } from '../infrastructure/persistence/prisma-resumen-mes.repository';
import { PrismaLecturaMesRepository } from '../infrastructure/persistence/prisma-lectura-mes.repository';
import { PrismaResumenAnualRepository } from '../infrastructure/persistence/prisma-resumen-anual.repository';
import { PrismaDetalleBucketRepository } from '../infrastructure/persistence/prisma-detalle-bucket.repository';
import { PrismaPeriodosConDatosReader } from '../infrastructure/persistence/prisma-periodos-con-datos.repository';
import { PrismaMovimientosMesRepository } from '../infrastructure/persistence/prisma-movimientos-mes.repository';
import { ExportarMovimientosUseCase } from '../application/use-cases/exportar-movimientos.use-case';
import { PrismaUltimoPeriodoConDatosReader } from '../infrastructure/persistence/prisma-ultimo-periodo-con-datos.repository';
import { PrismaReclasificarCategoriaRepository } from '../infrastructure/persistence/prisma-reclasificar-categoria.repository';
import { PrismaMarcarIgnoradoRepository } from '../infrastructure/persistence/prisma-marcar-ignorado.repository';
import { MarcarMovimientoIgnoradoUseCase } from '../application/use-cases/marcar-movimiento-ignorado.use-case';
import {
  PrismaTraspasoSugeridosReader,
  PrismaTraspasoWriter,
} from '../infrastructure/persistence/prisma-traspaso.repository';
import { SugerirTraspasosUseCase } from '../application/use-cases/sugerir-traspasos.use-case';
import { ConfirmarTraspasoUseCase } from '../application/use-cases/confirmar-traspaso.use-case';
import { DeshacerTraspasoUseCase } from '../application/use-cases/deshacer-traspaso.use-case';
import { DescartarTraspasoUseCase } from '../application/use-cases/descartar-traspaso.use-case';
import { PrismaCatalogoClasificacionRepository } from '../infrastructure/persistence/prisma-catalogo-clasificacion.repository';
import { PrismaReevaluarCategoriasReader } from '../infrastructure/persistence/prisma-reevaluar-categorias.reader';
import { PrismaReevaluarCategoriasWriter } from '../infrastructure/persistence/prisma-reevaluar-categorias.writer';
import { PrismaEliminarIngestaRepository } from '../infrastructure/persistence/prisma-eliminar-ingesta.repository';
import { PrismaCuentaRepository } from '../infrastructure/persistence/prisma-cuenta.repository';
import { AppleRevocadorIdentidadExterna } from '../infrastructure/identity/apple-revocador-identidad-externa';
import { PrismaRefreshTokenAppleRepository } from '../infrastructure/persistence/prisma-refresh-token-apple.repository';
import { NoopRevocadorIdentidadExterna } from '../infrastructure/identity/noop-revocador-identidad-externa';
import { PrismaEliminarMovimientoManualRepository } from '../infrastructure/persistence/prisma-eliminar-movimiento-manual.repository';
import { PrismaListarIngestasReader } from '../infrastructure/persistence/prisma-listar-ingestas.reader';
import { AesGcmCryptoService } from '../infrastructure/persistence/aes-gcm-crypto.service';
import { HmacBlindIndexService } from '../infrastructure/persistence/hmac-blind-index.service';
import {
  deriveBlindIndexKey,
  deriveLinkIntentKey,
} from './derive-blind-index-key';
import { createPinoLogger } from '../infrastructure/logging/pino-logger';
import { EmisorEventosProducto } from '../infrastructure/eventos/emisor-eventos-producto';

/**
 * Plazo máximo del apagado ordenado para terminar las tareas en segundo
 * plano (canje de Apple, hasta 5 s por llamada). Debe quedar por debajo del
 * período de gracia entre SIGTERM y SIGKILL de Render (30 s por defecto,
 * según la documentación de Render; no se pudo verificar sin red).
 */
export const PLAZO_DRENADO_APAGADO_MS = 8_000;

/** The retention purge of product events runs once a day (ADR-011 §2). */
const INTERVALO_PURGA_EVENTOS_MS = 24 * 60 * 60 * 1000;

/**
 * Composition Root — ensamblado del grafo de dependencias (ADR-028/029).
 *
 * Es el ÚNICO lugar donde todas las capas se tocan: infrastructure implementa
 * los puertos de application, application usa el dominio. Sin framework de DI:
 * el grafo se arma a mano con `new` y se lee de arriba a abajo. Los sub-grafos
 * grandes (ingesta, auth) viven en helpers `crear*` para mantener esto legible.
 *
 * ADR-029: `env` es el primer parámetro — `createPrismaClient(env)` y
 * `crearAuth(prisma, env)` lo reciben inyectado, sin leer `process.env` en
 * ningún punto de este grafo.
 */
export interface Container {
  /** Valida el token de sesión (cookie/Bearer). Lo usa el session middleware. */
  readonly validarSesion: ValidarSesionUseCase;
  /** 50/30/20 mensual — GET /api/resumen. */
  readonly calcularResumenMes: CalcularResumenMesUseCase;
  readonly obtenerLecturaMes: ObtenerLecturaMesUseCase;
  /** 50/30/20 anual — GET /api/resumen/anual. */
  readonly calcularResumenAnual: CalcularResumenAnualUseCase;
  /** Detalle de semáforo (US-049) — GET /api/resumen/semaforo. */
  readonly obtenerSemaforoDetalle: ObtenerSemaforoDetalleUseCase;
  /** Detalle de un bucket — GET /api/buckets/:bucket. */
  readonly obtenerDetalleBucket: ObtenerDetalleBucketUseCase;
  /** Detalle MES-BUCKET agrupado por categoría (US-051) — GET /api/buckets/:bucket/detalle. */
  readonly obtenerDetalleBucketMes: ObtenerDetalleBucketMesUseCase;
  /** Detalle MES-INGRESOS por origen (US-052) — GET /api/ingresos/mes. */
  readonly obtenerIngresosMes: ObtenerIngresosMesUseCase;
  /** Lista mensual consolidada — GET /api/movimientos. */
  readonly listarPeriodosConDatos: ListarPeriodosConDatosUseCase;
  readonly obtenerMovimientosMes: ObtenerMovimientosMesUseCase;
  readonly exportarMovimientos: ExportarMovimientosUseCase;
  /** Reclasificación manual — PATCH /api/transacciones/:id/categoria. */
  readonly reclasificarTransaccion: ReclasificarTransaccionUseCase;
  /** MOV-04 — PATCH /api/transacciones/:id/ignorado. */
  readonly marcarMovimientoIgnorado: MarcarMovimientoIgnoradoUseCase;
  /** Rule 4 — GET /api/traspasos/sugeridos. */
  readonly sugerirTraspasos: SugerirTraspasosUseCase;
  /** Rule 4 — POST /api/traspasos. */
  readonly confirmarTraspaso: ConfirmarTraspasoUseCase;
  /** Rule 4 — DELETE /api/traspasos/:id. */
  readonly deshacerTraspaso: DeshacerTraspasoUseCase;
  /** Rule 4 — POST /api/traspasos/descartados. */
  readonly descartarTraspaso: DescartarTraspasoUseCase;
  /** Re-evaluación masiva por patrones — POST /api/transacciones/reevaluar.
   * Re-corre CategorizarTransaccionUseCase con el catálogo ACTUAL del
   * usuario sobre TODAS sus transacciones persistidas. */
  readonly reevaluarCategorias: ReevaluarCategoriasUseCase;
  /** Pipeline de ingesta xlsx/pdf — POST /api/ingestas. */
  /** Seam de solo-lectura (US-003, US-057 D-12) — POST /api/ingestas/preview.
   * Recibe prisma/crypto/blindIndex pero cablea SOLO adapters de lectura
   * (PrismaAccountReader — sin upsert; PrismaTransaccionExistenteReader —
   * SELECT; catálogo reader). La garantía "nada se persiste" la imponen los
   * tipos de puerto read-only y el test de composición MANDATORY-BLOCKING de
   * PR4 (T-25). */
  readonly previewIngesta: PreviewIngestaUseCase;
  /** Único escritor del split preview→commit (US-057 PR4) — POST /api/ingestas/commit.
   * Wired with write adapters (PrismaAccountRepository, PrismaIngestaRepository)
   * via crearCommitIngesta; no-write guarantee belongs to previewIngesta. */
  readonly commitIngesta: CommitIngestaUseCase;
  /** Registro de movimiento manual (US-058) — POST /api/movimientos.
   * Narrow port: sentinel upsert + single Transaccion.create.
   * No Ingesta row, no file — type-first (Ingreso/Gasto discriminant). */
  readonly registrarMovimientoManual: RegistrarMovimientoManualUseCase;
  /** Borrado en cascada userId-isolado — DELETE /api/ingestas/:id. */
  readonly eliminarIngesta: EliminarIngestaUseCase;
  /** Borrado de un movimiento manual propio (correccion-movimientos-manuales,
   * ADR-040) — DELETE /api/movimientos/:id. Gate: `{id, origen: 'Manual',
   * account: {userId}}`, sin `$transaction` (hoja, sin cascada). */
  readonly eliminarMovimientoManual: EliminarMovimientoManualUseCase;
  /** Listado de ingestas del usuario — GET /api/ingestas. */
  readonly listarIngestas: ListarIngestasUseCase;
  readonly obtenerIngesta: ObtenerIngestaUseCase;
  /** Catálogo CRUD (US-038) — `/api/categorias` + `/api/patrones`. */
  readonly catalogo: CatalogoGraph;
  /** Eliminación de la cuenta propia — `DELETE /api/cuenta`. */
  readonly eliminarCuenta: EliminarCuentaUseCase;
  /** Edición de perfil (US-040, PR#1) — `PATCH /api/perfil`. */
  readonly perfil: PerfilGraph;
  /** Perfil de presupuesto (#110) — `GET/PUT /api/perfil/presupuesto`. */
  readonly perfilPresupuesto: PerfilPresupuestoGraph;
  readonly consentimientos: ConsentimientosGraph;
  /** Product events (ADR-011 §2) — `POST /api/eventos`. */
  readonly eventos: EventosGraph;
  readonly verificarConsentimientoCartolas: VerificarConsentimientoCartolasUseCase;
  /** Login por credenciales — POST /api/auth/login. */
  readonly login: LoginUseCase;
  /** Revocar sesión — POST /api/auth/logout. */
  readonly logout: LogoutUseCase;
  /** Cerrar sesión en todos los dispositivos — DELETE /api/sesiones (AUTH-06). */
  readonly cerrarSesiones: CerrarSesionesUseCase;
  /** Identidad del usuario autenticado — GET /api/auth/me. */
  readonly obtenerIdentidad: ObtenerIdentidadUseCase;
  /** Configuración remota de las apps (ADR-005 §4.5) — `GET /api/config`. */
  readonly obtenerConfiguracionApp: ObtenerConfiguracionAppUseCase;
  /** Plan de la cuenta (ADR-012 §2, ADR-015 §2) — `GET /api/plan`. */
  readonly obtenerPlan: ObtenerPlanUseCase;
  /** Puerta de las funciones de Plus (PLA-01). */
  readonly verificarPlus: VerificarPlusUseCase;
  /** The free plan window of visible months (S14). */
  readonly ventanaPlanGratis: VentanaPlanGratis;
  /**
   * Webhook de RevenueCat (ADR-012 §1). `undefined` sin
   * `REVENUECAT_WEBHOOK_SECRET`: la ruta responde 404.
   */
  readonly webhookRevenueCat?: WebhookRevenueCatGraph;
  /** Login con Google (AUTH-11..18) — `undefined` cuando el feature está
   * apagado (GOOGLE_CLIENT_ID/SECRET ausentes, design §4.3/§4.4). El TIPO
   * de este campo es el seam de activación: `googleAuth !== undefined` es
   * la única pregunta que `app.ts` hace para decidir qué router montar. */
  readonly googleAuth?: GoogleAuthGraph;
  /** Login con Google mobile nativo (AUTH-19..24, ADR-035) — `undefined`
   * cuando el feature está apagado (GOOGLE_CLIENT_ID_ANDROID ausente, design
   * §7). Gate de activación TOTALMENTE independiente de `googleAuth` (web,
   * AUTH-22) — ambos pueden estar en cualquier combinación on/off. */
  readonly googleAuthMobile?: GoogleAuthMobileGraph;
  /** Login con Apple (identity token nativo) — `undefined` cuando
   * APPLE_BUNDLE_ID está ausente. Gate independiente de los de Google. */
  readonly appleAuth?: AppleAuthGraph;
  /** Alta anónima y vinculación posterior (ADR-013). Siempre activo. */
  readonly crearCuentaAnonima: CuentaAnonimaGraph['crearCuentaAnonima'];
  readonly vincularIdentidad: CuentaAnonimaGraph['vincularIdentidad'];
  readonly altaAnonimaRateLimiter: CuentaAnonimaGraph['altaRateLimiter'];
  readonly vincularRateLimiter: CuentaAnonimaGraph['vincularRateLimiter'];
  readonly fusionarCuenta: CuentaAnonimaGraph['fusionarCuenta'];
  readonly fusionarRateLimiter: CuentaAnonimaGraph['fusionarRateLimiter'];
  /** Rate limiter de login (por IP + email). */
  readonly loginRateLimiter: LoginRateLimiter;
  /**
   * Starts the periodic jobs (the 13-month purge of product events): once now
   * and then once a day. Only the server bootstrap calls it, after listening.
   */
  readonly iniciarTareasPeriodicas: () => void;
  /** Cierra la conexión Prisma. Lo invoca el bootstrap ante SIGTERM/SIGINT. */
  readonly shutdown: () => Promise<void>;
  /** Logger estructurado (ADR-033 slice 2/A) — instancia única del composition
   * root, inyectada en `ProcessIngestaUseCase`. Disponible acá también para
   * cualquier otro consumidor futuro que necesite loguear a través del
   * grafo real (no del singleton de infraestructura `app-logger.ts`). */
  readonly logger: PinoLogger;
}

export function createContainer(
  env: Env,
  prisma: PrismaClient = createPrismaClient(env),
): Container {
  // Cifrado (ADR-013): UNA única instancia para todo el composition root,
  // decodificada de env.ENCRYPTION_KEY (ya validada como base64 de 32 bytes
  // por loadEnv) — se inyecta tanto en estos readers como en el pipeline de
  // ingesta (crearCommitIngesta) para que el ciphertext que escribe la
  // ingesta descifre con la misma clave. Construida ANTES de crearAuth
  // porque PrismaUserCredentialRepository (US-035) también la necesita.
  const encryptionKey = Buffer.from(env.ENCRYPTION_KEY, 'base64');
  const crypto = new AesGcmCryptoService(encryptionKey);
  // Blind index (US-035): la clave HMAC se DERIVA vía HKDF del MISMO
  // ENCRYPTION_KEY (ver derive-blind-index-key.ts) — no hay env var nuevo.
  // Slice 1: habilita `buscarPorEmail` (login) a buscar por
  // `WHERE emailBlindIndex = ...` en vez de por email en claro. Slice 2:
  // MISMA instancia reutilizada por `crearCommitIngesta` para que
  // `PrismaAccountRepository.ensure` busque/cree la cuenta por
  // `numeroCuentaBlindIndex` — ninguno de los dos es posible contra
  // ciphertext no-determinístico.
  const blindIndex = new HmacBlindIndexService(
    deriveBlindIndexKey(encryptionKey),
  );
  // Link-intent (US-041, design §3.4): SEGUNDA clave derivada del MISMO
  // ENCRYPTION_KEY, purpose-separada de blindIndex por `info`
  // (`derive-blind-index-key.ts`). Sitio único de derivación — nunca dentro
  // de `crearAuthGoogle` (GUARD non-negotiable, mismo hazard que el
  // incidente de producción de 2026-08-02).
  const linkIntentKey = deriveLinkIntentKey(encryptionKey);

  // Logging estructurado (ADR-033 slice 2/A): UNA instancia para todo el
  // composition root — pretty en development (legible en consola local),
  // JSON en el resto (production/test) para que el destino real (Render,
  // agregadores) reciba NDJSON parseable. `level` viene de `env.LOG_LEVEL`
  // (ya validado por `loadEnv`, default 'info') — construida ANTES de
  // `crearAuth`/`crearAuthGoogle`/`crearAuthGoogleMobile` porque los 6 use
  // cases de auth ahora la reciben inyectada (mismo patrón que
  // `crearCommitIngesta`).
  const logger = createPinoLogger({
    pretty: env.NODE_ENV === 'development',
    level: env.LOG_LEVEL,
  });

  const auth = crearAuth(prisma, env, crypto, blindIndex, logger);
  // Compartido: el apagado ordenado las drena antes de cerrar Prisma.
  const tareasEnSegundoPlano = new TareasEnSegundoPlano(logger);
  // Eventos de producto del servidor (ADR-011 §2, #389): best-effort, en
  // segundo plano, por las mismas tareas que el apagado drena.
  const eventosProducto = new PrismaEventoProductoRepository(prisma);
  const emisorEventos = new EmisorEventosProducto(
    eventosProducto,
    tareasEnSegundoPlano,
    new SystemReloj(),
    logger,
  );
  // 13-month retention of product events (ADR-011 §2, #389).
  const purgarEventosVencidos = new PurgarEventosVencidosUseCase(
    eventosProducto,
    new SystemReloj(),
    logger,
  );
  const purgaEventos = new TareaPeriodica(
    tareasEnSegundoPlano,
    async () => {
      await purgarEventosVencidos.execute();
    },
    INTERVALO_PURGA_EVENTOS_MS,
  );
  // Login con Google (design §4.3): `blindIndex` es la MISMA instancia
  // recién derivada arriba — nunca una segunda derivación (4R carry-forward,
  // design §5.5). `undefined` cuando GOOGLE_CLIENT_ID/SECRET están ausentes.
  const googleAuth = crearAuthGoogle(
    prisma,
    env,
    crypto,
    blindIndex,
    linkIntentKey,
    logger,
    emisorEventos,
  );
  // Login con Google mobile (design §7): gate independiente de `googleAuth`
  // (AUTH-22) — mismas instancias de `blindIndex`/`crypto` (ADR-041: el
  // signup cifra el email), nunca re-derivaciones.
  const googleAuthMobile = crearAuthGoogleMobile(
    prisma,
    env,
    blindIndex,
    crypto,
    logger,
    emisorEventos,
  );

  // Login con Apple: gate independiente (APPLE_BUNDLE_ID), mismas instancias
  // de `blindIndex`/`crypto` (el alta cifra el email), nunca re-derivaciones.
  // T4: el cliente de la API REST de Apple (canje del code + revocación) se
  // arma una vez y se comparte con la eliminación de cuenta.
  const clienteApple = crearClienteAppleAuth(env, logger);
  const appleAuth = crearAuthApple(
    prisma,
    env,
    blindIndex,
    crypto,
    logger,
    clienteApple,
    tareasEnSegundoPlano,
    emisorEventos,
  );

  const cuentaAnonima = crearCuentaAnonima(
    prisma,
    env,
    blindIndex,
    crypto,
    logger,
    emisorEventos,
  );

  // Plan rules (ADR-012, ADR-015): one reader, one clock and one trial rule
  // behind both `GET /api/plan` and the Plus gate, so they cannot disagree.
  const planReader = new PrismaPlanReader(prisma);
  const relojPlan = new SystemReloj();
  const reglaPrueba = {
    cobroActivoDesde: env.PLUS_BILLING_STARTS_AT ?? null,
    diasPrueba: env.PLUS_TRIAL_DAYS,
    diasAviso: DIAS_AVISO_FIN_PRUEBA,
  };
  const verificarPlus = new VerificarPlusUseCase(
    planReader,
    relojPlan,
    reglaPrueba,
  );
  // issue #747: período ausente ya no resuelve al mes en curso sino al
  // último mes del usuario con datos (resolverPeriodo). Cada use case de
  // lectura mensual recibe su PROPIA instancia de
  // PrismaUltimoPeriodoConDatosReader — mismo patrón un-`new`-por-use-case
  // stateless que PrismaResumenMesRepository/PrismaDetalleBucketRepository
  // en este mismo archivo (US-049 D-12 / US-051 D-10 / US-052 D-07).
  // #110: the summaries read the user's budget profile goals (PER-06). One
  // stateless instance shared by the readers and PUT /api/perfil/presupuesto.
  const perfilPresupuesto = new PrismaPerfilPresupuestoRepository(prisma);
  // S14: the free plan window of visible months, over the same Plus rule.
  const ventanaPlanGratis = new VentanaPlanGratis(
    verificarPlus,
    perfilPresupuesto,
    new PrismaUltimoPeriodoConDatosReader(prisma),
    relojPlan,
    env.FREE_PLAN_VISIBLE_MONTHS,
  );
  const calcularResumenMes = new CalcularResumenMesUseCase(
    new PrismaResumenMesRepository(prisma),
    new PrismaUltimoPeriodoConDatosReader(prisma),
    logger,
    perfilPresupuesto,
  );
  // #326: the month reading builds on the monthly summary.
  const obtenerLecturaMes = new ObtenerLecturaMesUseCase(
    calcularResumenMes,
    new PrismaLecturaMesRepository(prisma),
  );
  const calcularResumenAnual = new CalcularResumenAnualUseCase(
    new PrismaResumenAnualRepository(prisma),
    logger,
    perfilPresupuesto,
    ventanaPlanGratis,
  );
  // US-049, D-12: segunda instancia de PrismaResumenMesRepository (stateless,
  // sin costo) — matches el estilo un-`new`-por-use-case del archivo; no hay
  // helper `crear-*` para wiring de una sola línea (helpers son para
  // sub-grafos grandes como auth/ingesta).
  const obtenerSemaforoDetalle = new ObtenerSemaforoDetalleUseCase(
    new PrismaResumenMesRepository(prisma),
    new PrismaUltimoPeriodoConDatosReader(prisma),
    logger,
    perfilPresupuesto,
  );

  const obtenerDetalleBucket = new ObtenerDetalleBucketUseCase(
    new PrismaDetalleBucketRepository(prisma, crypto),
    new PrismaUltimoPeriodoConDatosReader(prisma),
    logger,
    perfilPresupuesto,
  );
  // US-051, D-10: UNA instancia de PrismaDetalleBucketRepository (misma
  // disciplina que el flat) + UNA de PrismaResumenMesRepository (segunda
  // instancia stateless, sin costo — precedente US-049 D-12). Sin helper
  // `crear-*`: helpers son para sub-grafos grandes; este wiring es de una
  // línea por repository, matches el estilo un-`new`-por-use-case del archivo.
  const obtenerDetalleBucketMes = new ObtenerDetalleBucketMesUseCase(
    new PrismaDetalleBucketRepository(prisma, crypto),
    new PrismaResumenMesRepository(prisma),
    new PrismaUltimoPeriodoConDatosReader(prisma),
    logger,
    perfilPresupuesto,
  );
  // US-052, D-07: TERCERA instancia de PrismaDetalleBucketRepository (misma
  // disciplina un-`new`-por-use-case de US-049 D-12 / US-051 D-10 — las
  // instancias son stateless, sin costo; el patrón del archivo es una por use
  // case, NO una compartida) + UNA de ObtenerIngresosMesUseCase. Sin helper
  // `crear-*`: helpers son para sub-grafos grandes; este wiring es de una
  // línea por repository.
  const obtenerIngresosMes = new ObtenerIngresosMesUseCase(
    new PrismaDetalleBucketRepository(prisma, crypto),
    new PrismaUltimoPeriodoConDatosReader(prisma),
    logger,
    perfilPresupuesto,
  );
  const listarPeriodosConDatos = new ListarPeriodosConDatosUseCase(
    new PrismaPeriodosConDatosReader(prisma),
    perfilPresupuesto,
    ventanaPlanGratis,
  );
  const movimientosReader = new PrismaMovimientosMesRepository(prisma, crypto);
  const obtenerMovimientosMes = new ObtenerMovimientosMesUseCase(
    movimientosReader,
    new PrismaUltimoPeriodoConDatosReader(prisma),
    logger,
    perfilPresupuesto,
  );
  const exportarMovimientos = new ExportarMovimientosUseCase(
    movimientosReader,
    logger,
  );
  const reclasificarTransaccion = new ReclasificarTransaccionUseCase(
    new PrismaReclasificarCategoriaRepository(prisma),
  );
  const marcarMovimientoIgnorado = new MarcarMovimientoIgnoradoUseCase(
    new PrismaMarcarIgnoradoRepository(prisma),
  );
  const traspasoWriter = new PrismaTraspasoWriter(prisma);
  const sugerirTraspasos = new SugerirTraspasosUseCase(
    new PrismaTraspasoSugeridosReader(prisma, crypto),
    new PrismaUltimoPeriodoConDatosReader(prisma),
    perfilPresupuesto,
  );
  const confirmarTraspaso = new ConfirmarTraspasoUseCase(traspasoWriter);
  const deshacerTraspaso = new DeshacerTraspasoUseCase(traspasoWriter);
  const descartarTraspaso = new DescartarTraspasoUseCase(traspasoWriter);
  // POST /api/transacciones/reevaluar: instancia PROPIA de
  // PrismaCatalogoClasificacionRepository (mismo patrón un-`new`-por-use-case
  // que PrismaResumenMesRepository arriba — stateless, sin costo) en vez de
  // reusar la que crearCommitIngesta arma internamente para el pipeline de
  // ingesta (encapsulada, no expuesta por el Container).
  const reevaluarCategorias = new ReevaluarCategoriasUseCase(
    new PrismaCatalogoClasificacionRepository(prisma),
    new PrismaReevaluarCategoriasReader(prisma, crypto),
    new PrismaReevaluarCategoriasWriter(prisma),
    new CategorizarTransaccionUseCase(logger),
    logger,
  );
  // IMP-24: the free plan imports from its first FREE_PLAN_MAX_BANKS banks.
  const limiteBancos = new LimiteBancosPlanGratis(
    verificarPlus,
    new PrismaBancosImportadosReader(prisma),
    env.FREE_PLAN_MAX_BANKS,
    new PrismaExclusionPorUsuario(prisma),
  );
  const previewIngesta = crearPreviewIngesta(
    prisma,
    crypto,
    blindIndex,
    logger,
    emisorEventos,
    limiteBancos,
  );
  const commitIngesta = crearCommitIngesta(
    prisma,
    crypto,
    blindIndex,
    logger,
    emisorEventos,
    limiteBancos,
  );
  const registrarMovimientoManual = crearRegistrarMovimientoManual(
    prisma,
    crypto,
    blindIndex,
    logger,
  );
  const eliminarIngesta = new EliminarIngestaUseCase(
    new PrismaEliminarIngestaRepository(prisma),
    logger,
  );
  const eliminarMovimientoManual = new EliminarMovimientoManualUseCase(
    new PrismaEliminarMovimientoManualRepository(prisma),
    logger,
  );
  const ingestasReader = new PrismaListarIngestasReader(prisma);
  const listarIngestas = new ListarIngestasUseCase(ingestasReader, logger);
  const obtenerIngesta = new ObtenerIngestaUseCase(
    ingestasReader,
    movimientosReader,
    logger,
  );
  // Revocación de Sign in with Apple al eliminar la cuenta (T4); no-op cuando
  // el cliente de Apple REST no está configurado.
  const eliminarCuenta = new EliminarCuentaUseCase(
    new PrismaCuentaRepository(prisma),
    clienteApple
      ? new AppleRevocadorIdentidadExterna(
          new PrismaRefreshTokenAppleRepository(prisma, crypto),
          clienteApple,
          logger,
        )
      : new NoopRevocadorIdentidadExterna(),
    logger,
    emisorEventos,
  );
  const catalogo = crearCatalogo(prisma, crypto, logger);
  // US-040: reusa las MISMAS instancias crypto/blindIndex derivadas arriba —
  // nunca una re-derivación (mismo carry-forward que googleAuth/googleAuthMobile).
  const perfil = crearPerfil(prisma, crypto, blindIndex, logger);
  const consentimientos = new PrismaConsentimientoRepository(prisma);
  const consentimientosGraph: ConsentimientosGraph = {
    listar: new ListarConsentimientosUseCase(consentimientos),
    aceptar: new AceptarConsentimientoUseCase(consentimientos, emisorEventos),
    revocar: new RevocarConsentimientoUseCase(consentimientos),
  };
  const perfilPresupuestoGraph: PerfilPresupuestoGraph = {
    obtener: new ObtenerPerfilPresupuestoUseCase(perfilPresupuesto),
    actualizar: new ActualizarPerfilPresupuestoUseCase(
      perfilPresupuesto,
      logger,
      verificarPlus,
      emisorEventos,
    ),
  };

  return {
    validarSesion: auth.validarSesion,
    calcularResumenMes,
    obtenerLecturaMes,
    calcularResumenAnual,
    obtenerSemaforoDetalle,
    obtenerDetalleBucket,
    obtenerDetalleBucketMes,
    obtenerIngresosMes,
    listarPeriodosConDatos,
    obtenerMovimientosMes,
    exportarMovimientos,
    reclasificarTransaccion,
    marcarMovimientoIgnorado,
    sugerirTraspasos,
    confirmarTraspaso,
    deshacerTraspaso,
    descartarTraspaso,
    reevaluarCategorias,
    previewIngesta,
    commitIngesta,
    registrarMovimientoManual,
    eliminarIngesta,
    eliminarMovimientoManual,
    listarIngestas,
    obtenerIngesta,
    catalogo,
    eliminarCuenta,
    perfil,
    perfilPresupuesto: perfilPresupuestoGraph,
    consentimientos: consentimientosGraph,
    eventos: {
      registrar: new RegistrarEventosProductoUseCase(
        new PrismaEventoProductoRepository(prisma),
      ),
    },
    verificarConsentimientoCartolas: new VerificarConsentimientoCartolasUseCase(
      consentimientos,
      env.CONSENTS_REQUIRED,
    ),
    login: auth.login,
    logout: auth.logout,
    cerrarSesiones: auth.cerrarSesiones,
    obtenerIdentidad: auth.obtenerIdentidad,
    webhookRevenueCat:
      env.REVENUECAT_WEBHOOK_SECRET === undefined
        ? undefined
        : {
            procesarEvento: new ProcesarEventoSuscripcionUseCase(
              new PrismaDerechosPlusWriter(prisma),
              logger,
            ),
            secreto: env.REVENUECAT_WEBHOOK_SECRET,
            productoFundador: env.REVENUECAT_FUNDADOR_PRODUCT_ID,
          },
    verificarPlus,
    ventanaPlanGratis,
    obtenerPlan: new ObtenerPlanUseCase(
      planReader,
      relojPlan,
      reglaPrueba,
      env.REVENUECAT_FUNDADOR_PRODUCT_ID === undefined
        ? null
        : env.FUNDADOR_SEATS,
      limiteBancos,
    ),
    obtenerConfiguracionApp: new ObtenerConfiguracionAppUseCase({
      // `getValue()` cannot throw: env.ts already validated both versions with
      // this same value object, and an invalid one fails the boot.
      versionMinima: {
        ios: VersionApp.crear(env.APP_MIN_VERSION_IOS).getValue(),
        android: VersionApp.crear(env.APP_MIN_VERSION_ANDROID).getValue(),
      },
      planGratis: {
        bancosMaximos: env.FREE_PLAN_MAX_BANKS,
        mesesVisibles: env.FREE_PLAN_VISIBLE_MONTHS,
      },
      flagsActivos: env.APP_FLAGS,
    }),
    googleAuth,
    googleAuthMobile,
    appleAuth,
    crearCuentaAnonima: cuentaAnonima.crearCuentaAnonima,
    vincularIdentidad: cuentaAnonima.vincularIdentidad,
    altaAnonimaRateLimiter: cuentaAnonima.altaRateLimiter,
    vincularRateLimiter: cuentaAnonima.vincularRateLimiter,
    fusionarCuenta: cuentaAnonima.fusionarCuenta,
    fusionarRateLimiter: cuentaAnonima.fusionarRateLimiter,
    loginRateLimiter: auth.loginRateLimiter,
    iniciarTareasPeriodicas: () => purgaEventos.iniciar(),
    shutdown: async () => {
      purgaEventos.detener();
      await tareasEnSegundoPlano.drenar(PLAZO_DRENADO_APAGADO_MS);
      await prisma.$disconnect();
    },
    logger,
  };
}
