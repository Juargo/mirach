import { PlanPlusRequeridoError } from '../../../domain/errors/plan-plus-requerido.error';
import { PLAN_PLUS_REQUERIDO } from './exigir-plus';
import type { Router, RequestHandler } from 'express';
import multer from 'multer';
import type { ProcessIngestaError } from '../../../application/use-cases/process-ingesta.use-case';
import { EliminarIngestaUseCase } from '../../../application/use-cases/eliminar-ingesta.use-case';
import { ListarIngestasUseCase } from '../../../application/use-cases/listar-ingestas.use-case';
import { ObtenerIngestaUseCase } from '../../../application/use-cases/obtener-ingesta.use-case';
import { PreviewIngestaUseCase } from '../../../application/use-cases/preview-ingesta.use-case';
import {
  CommitIngestaUseCase,
  CommitIngestaError,
} from '../../../application/use-cases/commit-ingesta.use-case';
import { MulterFileReaderAdapter } from '../../http/multer-file-reader.adapter';
import { aIngestaListItemDto } from '../../http/dto/ingesta-list.dto';
import { aIngestaDetalleDto } from '../../http/dto/ingesta-detalle.dto';
import { aPreviewIngestaDto } from '../../http/dto/preview-ingesta.dto';
import {
  parseEdits,
  aCommitIngestaResponseDto,
} from '../../http/dto/commit-ingesta.dto';
import { PersistenciaFallidaError } from '../../../domain/errors/persistencia-fallida.error';
import { ExtensionNoPermitidaError } from '../../../domain/errors/extension-no-permitida.error';
import { BancoNoReconocidoError } from '../../../domain/errors/banco-no-reconocido.error';
import { EstructuraInvalidaError } from '../../../domain/errors/estructura-invalida.error';
import { NormalizacionInvalidaError } from '../../../domain/errors/normalizacion-invalida.error';
import { PdfInvalidoError } from '../../../domain/errors/pdf-invalido.error';
import { PdfSinTextoError } from '../../../domain/errors/pdf-sin-texto.error';
import { PdfExcedeLimiteError } from '../../../domain/errors/pdf-excede-limite.error';
import { CartolaTarjetaNoSoportadaError } from '../../../domain/errors/cartola-tarjeta-no-soportada.error';
import { EstructuraPdfInvalidaError } from '../../../domain/errors/estructura-pdf-invalida.error';
import { RangoFechasInvalidoError } from '../../../domain/errors/rango-fechas-invalido.error';
import { SinMovimientosError } from '../../../domain/errors/sin-movimientos.error';
import { CatalogoIncompletoError } from '../../../domain/errors/catalogo-incompleto.error';
import { CategorizacionFallidaError } from '../../../domain/errors/categorizacion-fallida.error';
import { EdicionesInvalidasError } from '../../../domain/errors/ediciones-invalidas.error';
import { RowIndexFueraDeRangoError } from '../../../domain/errors/row-index-fuera-de-rango.error';
import { CategoriaFueraDeCatalogoError } from '../../../domain/errors/categoria-fuera-de-catalogo.error';
import { IngestaNoEncontradaError } from '../../../domain/errors/ingesta-no-encontrada.error';
import { PdfProtegidoError } from '../../../domain/errors/pdf-protegido.error';
import { VerificarConsentimientoCartolasUseCase } from '../../../application/use-cases/consentimientos.use-case';
import { responderErrorTraducido } from './responder-error-traducido';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

/**
 * MAX_PASSWORD_LENGTH — cap de caracteres para el campo `password` opcional
 * (design.md D-08). `subirArchivo()` (usado por preview) NO tiene mapeo `LIMIT_FIELD_VALUE`→400 como `subirArchivoConEdits()`
 * — un campo de texto que supere el default de busboy (1 MiB) dispararía un
 * 500 vía el error middleware genérico. Este cap MITIGA el caso común (una
 * password real nunca se acerca a este límite) validando ANTES de usar el
 * valor; no cierra el caso extremo (>1 MiB) porque ese falla en el parseo de
 * multer, antes de que el handler alcance a correr — cerrarlo del todo
 * exigiría copiar el bloque `LIMIT_FIELD_VALUE` a `subirArchivo()`.
 */
const MAX_PASSWORD_LENGTH = 500;

/**
 * Mensaje de usuario final para un `CategorizacionFallidaError` — cubre DOS
 * causas distintas que comparten el mismo 503:
 *   - Catálogo de clasificación CAÍDO (issue #778 tramo 5a): `findAll` o
 *     `buscarCategoriaPorDefecto` de `ICatalogoClasificacion` fallan por un
 *     problema de infraestructura ANTES de persistir nada.
 *   - WRITER de buckets fallando DESPUÉS de persistir (issue #778 tramo
 *     5a-bis, solo alcanzable en el pipeline del CLI): la ingesta se
 *     revierte (`ProcessIngestaUseCase.revertirYRechazar`) y responde con
 *     este mismo error.
 * A diferencia de `CatalogoIncompletoError` (409, error de configuración,
 * permanente hasta que un operador lo arregle), ambas causas son
 * TRANSITORIAS: reintentar el mismo request sí puede funcionar.
 *
 * Registro neutro, sin jerga de dominio/puertos — el usuario nunca ve
 * "catálogo", "port" ni nombres de clase, solo que fue un problema nuestro,
 * que su archivo está bien, y que no se importó nada.
 */
const MENSAJE_CATALOGO_NO_DISPONIBLE =
  'Tuvimos un problema temporal de nuestro lado y no pudimos procesar tu archivo. ' +
  'Tu archivo está bien y no se importó ningún movimiento. Intenta de nuevo en unos minutos.';

/** Shared 404 text of `GET` and `DELETE /api/ingestas/:id` (anti-enumeration). */
const INGESTA_NO_ENCONTRADA =
  'La cartola no existe o no pertenece al usuario autenticado.';

/** Deps de `registrarIngestas` (US-018, design.md §6.1; +previewIngesta
 * US-003; +commitIngesta US-057 PR4). */
export interface IngestaRoutesDeps {
  eliminarIngesta: EliminarIngestaUseCase;
  listarIngestas: ListarIngestasUseCase;
  /** Detail of one import, with what it brought in (#143, screen 46). */
  obtenerIngesta: ObtenerIngestaUseCase;
  previewIngesta: PreviewIngestaUseCase;
  /** Commit use case — the ONLY writer in the preview→commit split (US-057). */
  commitIngesta: CommitIngestaUseCase;
  /** Gate ahead of every route that reads a statement (#112, PRI-02). */
  verificarConsentimientoCartolas: VerificarConsentimientoCartolasUseCase;
}

/**
 * registrarIngestas — port del IngestaController (ADR-028).
 *
 * POST /api/ingestas/preview y POST /api/ingestas/commit (multipart, campo
 * `file`): `MulterFileReaderAdapter` (framework-agnóstico, reusado de http/)
 * traduce el `Express.Multer.File` al port `IFileReader`.
 *
 * GET /api/ingestas → lista las ingestas del usuario autenticado (US-018,
 * ING-03). DELETE /api/ingestas/:id → borrado en cascada userId-isolado
 * (US-018, ING-01/ING-02); 404 anti-enumeración cuando no existe o no es del
 * usuario, 204 sin body en éxito.
 *
 * Errores de validación del archivo del cliente → 400; fallo de infra
 * (persistencia) → 500; catálogo de clasificación CAÍDO O writer de buckets
 * fallando post-persist (issue #778 tramos 5a/5a-bis, ambos
 * `CategorizacionFallidaError`) → 503 CATALOGO_NO_DISPONIBLE, distinto
 * del catálogo INCOMPLETO (409 CATALOGO_INCOMPLETO, tramo 3, permanente).
 * Todos los mensajes son seguros (nunca interpolan montos ni datos crudos).
 * El userId viene del session middleware.
 *
 * Toda respuesta de error de mutación (POST /commit, DELETE)
 * pasa por `responderErrorTraducido` (issue #507), incluido el branch de
 * DELETE que resuelve el error con `instanceof` en vez de un traductor
 * `aXHttpError` dedicado.
 *
 * Consentimiento de cartolas (#112): `exigirConsentimiento` corre ANTES de
 * multer en las tres rutas que importan, así que sin consentimiento vigente el
 * archivo no se lee (409 CONSENTIMIENTO_CARTOLAS_REQUERIDO). Un fallo de la
 * consulta va a `next` y termina en 500: nunca deja pasar la importación.
 */
export function registrarIngestas(
  router: Router,
  deps: IngestaRoutesDeps,
): void {
  const exigirConsentimiento: RequestHandler = async (req, res, next) => {
    try {
      const result = await deps.verificarConsentimientoCartolas.execute({
        userId: req.userId!,
      });

      if (result.isFail()) {
        responderErrorTraducido(res, {
          status: 409,
          code: 'CONSENTIMIENTO_CARTOLAS_REQUERIDO',
          message: result.getError().message,
        });
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };

  // POST /api/ingestas/preview (US-003, design.md §8, D1): sub-path distinto
  // (no un flag ?dryRun) — reusa el mismo gate multipart (`subirArchivo`) y el
  // mismo `aHttpError`. US-057 (D-12): preview AHORA escopa por tenant — el
  // dedup y las sugerencias del catálogo son per-usuario, así que forwarda
  // `userId` (deriva de sessionMiddleware, req.userId). Esto reemplaza la nota
  // §3.3 previa ("no forwarda userId") que quedó obsoleta con la extensión.
  router.post(
    '/ingestas/preview',
    exigirConsentimiento,
    subirArchivo(),
    async (req, res, next) => {
      try {
        const file = req.file;
        if (!file) {
          res.status(400).json({
            message:
              'No se recibió ningún archivo. Envía el archivo en el campo "file".',
          });
          return;
        }

        // Password opcional para desbloquear un PDF cifrado (design.md D-08).
        // Leído igual que `edits` en el commit handler — multer ya lo parsea a
        // req.body porque es un campo de texto plano en el mismo multipart.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        const rawPassword: unknown = req.body?.password;
        if (
          typeof rawPassword === 'string' &&
          rawPassword.length > MAX_PASSWORD_LENGTH
        ) {
          res.status(400).json({
            message: 'La clave excede la longitud máxima permitida.',
          });
          return;
        }
        const password =
          typeof rawPassword === 'string' ? rawPassword : undefined;

        const fileReader = new MulterFileReaderAdapter(file);
        // US-057 PR2: PreviewIngestaInput now requires userId for per-row dedup scoping (D-06).
        const result = await deps.previewIngesta.execute({
          fileReader,
          userId: req.userId!,
          password,
        });

        if (result.isFail()) {
          responderErrorTraducido(res, aHttpError(result.getError()));
          return;
        }

        res.status(200).json(aPreviewIngestaDto(result.getValue()));
      } catch (err) {
        next(err);
      }
    },
  );

  // POST /api/ingestas/commit (US-057, design §1/D-02/D-03/D-13/D-18):
  // uses subirArchivoConEdits() — own multer instance with fieldSize: 256 KB (D-02).
  // Handler: parseEdits → 400 on fail; commitIngesta.execute → 201 with CommitIngestaResponseDto.
  router.post(
    '/ingestas/commit',
    exigirConsentimiento,
    subirArchivoConEdits(),
    async (req, res, next) => {
      try {
        const file = req.file;
        if (!file) {
          res.status(400).json({
            message:
              'No se recibió ningún archivo. Envía el archivo en el campo "file".',
          });
          return;
        }

        // Parse + shape-validate edits at the infra boundary (D-03).
        // req.body is typed as `any` by Express; narrow explicitly before passing.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        const rawEdits: unknown = req.body?.edits;
        const editsResult = parseEdits(
          typeof rawEdits === 'string' ? rawEdits : undefined,
        );
        if (editsResult.isFail()) {
          const { status, message } = aCommitHttpError(editsResult.getError());
          res.status(status).json({ message });
          return;
        }

        // Password opcional para desbloquear un PDF cifrado (design.md D-08).
        // `subirArchivoConEdits()` ya cubre LIMIT_FIELD_VALUE (256 KB) para
        // cualquier campo de texto de este multer instance — no se duplica
        // el guard de longitud del preview handler acá (D-08, sin riesgo de
        // 500 en esta ruta).
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        const rawPassword: unknown = req.body?.password;
        const password =
          typeof rawPassword === 'string' ? rawPassword : undefined;

        const fileReader = new MulterFileReaderAdapter(file);
        const result = await deps.commitIngesta.execute({
          fileReader,
          userId: req.userId!,
          edits: editsResult.getValue(),
          password,
        });

        if (result.isFail()) {
          responderErrorTraducido(res, aCommitHttpError(result.getError()));
          return;
        }

        res.status(201).json(aCommitIngestaResponseDto(result.getValue()));
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/ingestas', async (req, res, next) => {
    try {
      const ingestas = await deps.listarIngestas.execute(req.userId!);
      res.status(200).json({ ingestas: ingestas.map(aIngestaListItemDto) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/ingestas/:id', async (req, res, next) => {
    try {
      const result = await deps.obtenerIngesta.execute({
        userId: req.userId!,
        ingestaId: req.params.id,
      });

      if (result.isFail()) {
        const error = result.getError();
        if (error instanceof IngestaNoEncontradaError) {
          responderErrorTraducido(res, {
            status: 404,
            message: INGESTA_NO_ENCONTRADA,
          });
          return;
        }
        const _exhaustive: never = error;
        void _exhaustive;
        responderErrorTraducido(res, {
          status: 500,
          message: 'Error inesperado',
        });
        return;
      }

      res.status(200).json(aIngestaDetalleDto(result.getValue()));
    } catch (err) {
      next(err);
    }
  });

  router.delete('/ingestas/:id', async (req, res, next) => {
    try {
      const result = await deps.eliminarIngesta.execute({
        userId: req.userId!,
        ingestaId: req.params.id,
      });

      if (result.isFail()) {
        const error = result.getError();
        if (error instanceof IngestaNoEncontradaError) {
          responderErrorTraducido(res, {
            status: 404,
            message: INGESTA_NO_ENCONTRADA,
          });
          return;
        }
        const _exhaustive: never = error;
        void _exhaustive;
        responderErrorTraducido(res, {
          status: 500,
          message: 'Error inesperado',
        });
        return;
      }

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });
}

/**
 * subirArchivo — multer en memoria (sin escribir a disco, límite 10 MB) +
 * traducción del error `LIMIT_FILE_SIZE` a 400 (el equivalente del
 * UploadTooLargeFilter de Nest: un archivo sobre el límite es validación del
 * archivo del cliente, no un 413/500).
 */
function subirArchivo(): RequestHandler {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_SIZE },
  }).single('file');

  return (req, res, next) => {
    upload(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({
          message: 'El archivo excede el tamaño máximo permitido (10 MB).',
        });
        return;
      }
      if (err) {
        next(err);
        return;
      }
      next();
    });
  };
}

/**
 * subirArchivoConEdits — own multer instance for the commit route (D-02).
 *
 * Distinct from subirArchivo() — adds fieldSize: 256 KB for the `edits` text
 * field (≈ 4000 edit entries at ~64 B each). The shared subirArchivo() is NOT
 * modified; it keeps only fileSize and is used by the preview route.
 */
function subirArchivoConEdits(): RequestHandler {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_FILE_SIZE,
      fieldSize: 256 * 1024, // 256 KB cap for the edits JSON text field (D-02)
    },
  }).single('file');

  return (req, res, next) => {
    upload(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({
          message: 'El archivo excede el tamaño máximo permitido (10 MB).',
        });
        return;
      }
      // Un `edits` sobre el cap de `fieldSize` (256 KB) es validación del request
      // del cliente (no un fallo de infra): mapea a 400 con mensaje fijo, NUNCA
      // el payload. Multer emite el código `LIMIT_FIELD_VALUE` ("Field value too
      // long") cuando un valor de campo de texto supera `limits.fieldSize`.
      if (
        err instanceof multer.MulterError &&
        err.code === 'LIMIT_FIELD_VALUE'
      ) {
        res.status(400).json({
          message: 'El campo edits excede el tamaño máximo permitido (256 KB).',
        });
        return;
      }
      if (err) {
        next(err);
        return;
      }
      next();
    });
  };
}

/**
 * aCommitHttpError — maps CommitIngestaError union to HTTP status + message.
 *
 * Exhaustive never guard (mirrors aHttpError above) — any new CommitIngestaError
 * member not handled here will produce a compile error (D-18).
 * Pipeline + overlay-validation errors → 400; infra errors → 500.
 */
function aCommitHttpError(error: CommitIngestaError): {
  status: number;
  message: string;
  code?: string;
} {
  // IMP-24: the free plan imports from its first banks only. Nothing was
  // persisted: not a failed import.
  if (error instanceof PlanPlusRequeridoError) {
    return { status: 403, message: error.message, code: PLAN_PLUS_REQUERIDO };
  }
  // Infrastructure errors → 500
  if (error instanceof PersistenciaFallidaError) {
    return { status: 500, message: error.message };
  }
  // Catálogo de clasificación CAÍDO (issue #778 tramo 5a) → 503, no 500: a
  // diferencia de un fallo de persistencia genérico, este SÍ es
  // transitorio/reintentable — el `code` propio se lo dice al cliente para
  // que distinga esta caída de un `CatalogoIncompletoError` (409,
  // permanente) más abajo. Mensaje fijo de usuario final, nunca
  // `error.message` (que trae el `motivo` técnico interno del error).
  if (error instanceof CategorizacionFallidaError) {
    return {
      status: 503,
      message: MENSAJE_CATALOGO_NO_DISPONIBLE,
      code: 'CATALOGO_NO_DISPONIBLE',
    };
  }
  // PDF protegido con password (design.md D-01/D-03/D-09) — mapeo
  // discriminado por `error.motivo`: el cliente necesita distinguir "falta
  // password" de "password incorrecta" para decidir si pedirla por primera
  // vez o mostrar un mensaje de reintento (Slice 4, D-10). El carve-out de
  // NO-registro-FALLIDA vive en CommitIngestaUseCase (D-09), no acá.
  if (error instanceof PdfProtegidoError) {
    return {
      status: 400,
      message: error.message,
      code:
        error.motivo === 'requiere-password'
          ? 'PDF_PROTEGIDO'
          : 'PDF_PASSWORD_INCORRECTA',
    };
  }
  // Zero-movement guard (design.md D-07/D-08/D-09) — cero filas detectadas y
  // estructuralmente válidas no es un éxito silencioso, es un error de
  // cliente accionable.
  if (error instanceof SinMovimientosError) {
    return { status: 400, message: error.message, code: 'SIN_MOVIMIENTOS' };
  }
  // IMP-06: la app distingue estas causas por `code`, no por el texto.
  if (error instanceof PdfSinTextoError) {
    return { status: 400, message: error.message, code: 'PDF_ESCANEADO' };
  }
  // ADR-009 §3: too many pages or too slow to read. Only another file helps.
  if (error instanceof PdfExcedeLimiteError) {
    return { status: 400, message: error.message, code: 'PDF_EXCEDE_LIMITE' };
  }
  if (error instanceof BancoNoReconocidoError) {
    return {
      status: 400,
      message: error.message,
      code: 'BANCO_NO_RECONOCIDO',
    };
  }
  // IMP-02: a credit card statement is not read in v1 (screen 37).
  if (error instanceof CartolaTarjetaNoSoportadaError) {
    return {
      status: 400,
      message: error.message,
      code: 'CARTOLA_TARJETA_NO_SOPORTADA',
    };
  }
  // Catálogo DISPONIBLE pero INCOMPLETO (#778 tramo 3/5) → 409, no 400: el
  // archivo del cliente está bien, lo que está mal es el ESTADO de la cuenta
  // (falta la categoría Desconocido del bucket por defecto) — y reintentar
  // el mismo request no sirve de nada hasta que el usuario arregle su
  // catálogo. Distinto de un catálogo CAÍDO (infra), que ni siquiera llega a
  // producir este error — sigue degradando en silencio como hoy.
  if (error instanceof CatalogoIncompletoError) {
    return { status: 409, message: error.message, code: 'CATALOGO_INCOMPLETO' };
  }
  // Client errors (file + overlay validation) → 400
  if (
    error instanceof ExtensionNoPermitidaError ||
    error instanceof EstructuraInvalidaError ||
    error instanceof NormalizacionInvalidaError ||
    error instanceof PdfInvalidoError ||
    error instanceof EstructuraPdfInvalidaError ||
    error instanceof RangoFechasInvalidoError ||
    error instanceof EdicionesInvalidasError ||
    error instanceof RowIndexFueraDeRangoError ||
    error instanceof CategoriaFueraDeCatalogoError
  ) {
    return { status: 400, message: error.message };
  }
  const _exhaustive: never = error;
  void _exhaustive;
  return { status: 500, message: 'Error inesperado' };
}

/**
 * Mapea cada variante de ProcessIngestaError a su status. Explícito por tipo
 * con guarda de exhaustividad: una variante nueva sin mapear deja de compilar
 * en vez de caer a un status equivocado.
 */
function aHttpError(error: ProcessIngestaError | PlanPlusRequeridoError): {
  status: number;
  message: string;
  code?: string;
} {
  // IMP-24: the free plan imports from its first banks only. Nothing was
  // persisted: not a failed import.
  if (error instanceof PlanPlusRequeridoError) {
    return { status: 403, message: error.message, code: PLAN_PLUS_REQUERIDO };
  }
  if (error instanceof PersistenciaFallidaError) {
    // Fallo de infraestructura (DB) — no es culpa del archivo enviado.
    return { status: 500, message: error.message };
  }
  // Catálogo de clasificación CAÍDO (issue #778 tramo 5a) → 503, no 500 —
  // mismo mapeo y mismo razonamiento que `aCommitHttpError` arriba: esta
  // caída es transitoria (reintentar puede funcionar), a diferencia de un
  // `CatalogoIncompletoError` (409, permanente) más abajo.
  if (error instanceof CategorizacionFallidaError) {
    return {
      status: 503,
      message: MENSAJE_CATALOGO_NO_DISPONIBLE,
      code: 'CATALOGO_NO_DISPONIBLE',
    };
  }
  // PDF protegido con password (design.md D-01/D-03) — mismo mapeo
  // discriminado por `error.motivo` que aCommitHttpError arriba.
  if (error instanceof PdfProtegidoError) {
    return {
      status: 400,
      message: error.message,
      code:
        error.motivo === 'requiere-password'
          ? 'PDF_PROTEGIDO'
          : 'PDF_PASSWORD_INCORRECTA',
    };
  }
  // Zero-movement guard (design.md D-07/D-08/D-09) — mismo mapeo que
  // aCommitHttpError arriba.
  if (error instanceof SinMovimientosError) {
    return { status: 400, message: error.message, code: 'SIN_MOVIMIENTOS' };
  }
  // IMP-06: la app distingue estas causas por `code`, no por el texto.
  if (error instanceof PdfSinTextoError) {
    return { status: 400, message: error.message, code: 'PDF_ESCANEADO' };
  }
  // ADR-009 §3: too many pages or too slow to read. Only another file helps.
  if (error instanceof PdfExcedeLimiteError) {
    return { status: 400, message: error.message, code: 'PDF_EXCEDE_LIMITE' };
  }
  if (error instanceof BancoNoReconocidoError) {
    return {
      status: 400,
      message: error.message,
      code: 'BANCO_NO_RECONOCIDO',
    };
  }
  // IMP-02: a credit card statement is not read in v1 (screen 37).
  if (error instanceof CartolaTarjetaNoSoportadaError) {
    return {
      status: 400,
      message: error.message,
      code: 'CARTOLA_TARJETA_NO_SOPORTADA',
    };
  }
  // Catálogo DISPONIBLE pero INCOMPLETO (#778 tramo 3/5) → 409, no 400: mismo
  // razonamiento que `aCommitHttpError` arriba — el archivo está bien, el
  // estado de la cuenta no, y reintentar el mismo request no arregla nada.
  // Un catálogo CAÍDO (infra) sigue degradando en silencio, nunca produce
  // este error.
  if (error instanceof CatalogoIncompletoError) {
    return { status: 409, message: error.message, code: 'CATALOGO_INCOMPLETO' };
  }
  if (
    error instanceof ExtensionNoPermitidaError ||
    error instanceof EstructuraInvalidaError ||
    error instanceof NormalizacionInvalidaError ||
    error instanceof PdfInvalidoError ||
    error instanceof EstructuraPdfInvalidaError ||
    error instanceof RangoFechasInvalidoError
  ) {
    // Errores de validación del archivo enviado por el cliente.
    return { status: 400, message: error.message };
  }
  const _exhaustive: never = error;
  void _exhaustive;
  return { status: 500, message: 'Error inesperado' };
}
