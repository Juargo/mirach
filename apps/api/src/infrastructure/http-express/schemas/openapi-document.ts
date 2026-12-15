import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { z } from 'zod';
import {
  createDocument,
  type ZodOpenApiOperationObject,
  type ZodOpenApiPathsObject,
} from 'zod-openapi';

import { versionResponseSchema } from './version.schema';
import { resumenQuerySchema, resumenResponseSchema } from './resumen.schema';
import { lecturaMesResponseSchema } from './lectura-mes.schema';
import {
  semaforoDetalleQuerySchema,
  semaforoDetalleResponseSchema,
} from './semaforo-detalle.schema';
import {
  resumenAnualQuerySchema,
  resumenAnualResponseSchema,
} from './resumen-anual.schema';
import {
  movimientosQuerySchema,
  movimientosResponseSchema,
} from './movimientos.schema';
import {
  traspasoCreadoResponseSchema,
  traspasoParRequestSchema,
  traspasoPathParamsSchema,
  traspasosSugeridosQuerySchema,
  traspasosSugeridosResponseSchema,
} from './traspasos.schema';
import {
  bucketsPathParamsSchema,
  bucketsQuerySchema,
  bucketsResponseSchema,
} from './buckets.schema';
import {
  bucketDetalleMesQuerySchema,
  bucketDetalleMesResponseSchema,
} from './bucket-detalle-mes.schema';
import {
  ingresosMesQuerySchema,
  ingresosMesResponseSchema,
} from './ingresos-mes.schema';
import { periodosResponseSchema } from './periodos.schema';
import { planResponseSchema } from './plan.schema';
import {
  ingestasResponseSchema,
  ingestaDetalleResponseSchema,
} from './ingestas.schema';
import {
  previewIngestaRequestSchema,
  previewIngestaResponseSchema,
} from './ingesta-preview.schema';
import {
  commitIngestaRequestSchema,
  commitIngestaResponseSchema,
} from './ingesta-commit.schema';
import { ingestaDeletePathParamsSchema } from './ingesta-delete.schema';
import { movimientoDeletePathParamsSchema } from './movimiento-delete.schema';
import { authMeResponseSchema } from './auth-me.schema';
import {
  authLoginRequestSchema,
  authLoginResponseSchema,
} from './auth-login.schema';
import { authGoogleTokenRequestSchema } from './auth-google-token.schema';
import { authAppleTokenRequestSchema } from './auth-apple-token.schema';
import {
  authAnonimoRequestSchema,
  cuentaFusionarRequestSchema,
  cuentaFusionarResponseSchema,
  fusionRechazadaResponseSchema,
  cuentaVincularAppleRequestSchema,
  cuentaVincularGoogleRequestSchema,
  identidadInvalidaResponseSchema,
  terminosNoAceptadosResponseSchema,
  vinculacionRechazadaResponseSchema,
} from './cuenta-anonima.schema';
import {
  bodyInvalidoResponseSchema,
  servicioNoDisponibleResponseSchema,
} from './auth-error.schema';
import { authCapabilitiesResponseSchema } from './auth-capabilities.schema';
import { configHeadersSchema, configResponseSchema } from './config.schema';
import {
  consentimientoParamsSchema,
  consentimientoRequestSchema,
  consentimientoResponseSchema,
  consentimientosResponseSchema,
} from './consentimientos.schema';
import { eventosRequestSchema } from './eventos.schema';
import {
  transaccionesCategoriaPathParamsSchema,
  transaccionesCategoriaRequestSchema,
  transaccionesCategoriaResponseSchema,
  transaccionesIgnoradoRequestSchema,
  transaccionesIgnoradoResponseSchema,
  transaccionesParecidosQuerySchema,
  transaccionesParecidosResponseSchema,
} from './transacciones-categoria.schema';
import {
  categoriaCreateRequestSchema,
  categoriaUpdateRequestSchema,
  categoriaIdPathParamsSchema,
  categoriaResponseSchema,
  catalogoResponseSchema,
} from './categorias.schema';
import {
  patronCreateRequestSchema,
  patronUpdateRequestSchema,
  patronIdPathParamsSchema,
  patronVistaPreviaRequestSchema,
  patronVistaPreviaResponseSchema,
  patronResponseSchema,
  patronCreateResponseSchema,
} from './patrones.schema';
import {
  catalogoErrorResponseSchema,
  catalogoProhibidoErrorResponseSchema,
  planPlusRequeridoErrorResponseSchema,
} from './catalogo-error.schema';
import {
  ingestaCatalogoIncompletoResponseSchema,
  ingestaCatalogoNoDisponibleResponseSchema,
  ingestaErrorResponseSchema,
  serverErrorResponseSchema,
} from './ingesta-error.schema';
import {
  respuesta401Credenciales,
  respuesta401Protegida,
  respuesta401SoloApiKey,
} from './unauthorized-responses';
import {
  perfilUpdateRequestSchema,
  perfilErrorResponseSchema,
  passwordUpdateRequestSchema,
} from './perfil.schema';
import {
  perfilPresupuestoUpdateRequestOpenApiSchema,
  perfilPresupuestoResponseSchema,
} from './perfil-presupuesto.schema';
import {
  cuentaDeleteRequestSchema,
  cuentaErrorResponseSchema,
} from './cuenta.schema';
import { sesionesErrorResponseSchema } from './sesiones.schema';
import {
  vincularGoogleRequestSchema,
  vincularGoogleResponseSchema,
  desvincularGoogleRequestSchema,
} from './perfil-google.schema';
// Note: registrarMovimientoManualSchema (z.discriminatedUnion with .strict()) is used
// at the route boundary for runtime validation. For the OpenAPI document we use a
// separate z.union schema (registrarMovimientoManualRequestOpenApiSchema) because
// zod-openapi v5 crashes when iterating the branches of z.discriminatedUnion for
// oneOf emission. The document schema uses z.union instead, which emits anyOf.
// The Ingreso variant carries .strict() here too, so additionalProperties:false is
// emitted and the document matches the runtime rejection of stray bucket/categoriaId.
// Deviation: runtime uses discriminatedUnion (faster branch selection); document uses
// union with strict Ingreso object. Validation behaviour is equivalent for valid bodies;
// the strict rejection of stray fields is identical in both paths.

/**
 * `buildOpenApiDocument()` is the single source of the OpenAPI 3.1.0 contract
 * (openapi-contract-express design, ADR-011 amend). It is PURE — no
 * container, no env, no DB — so it can run at build time
 * (`scripts/emit-openapi.ts`, against the `api` CI job that has no
 * database) and in unit tests alike.
 *
 * `version` is read from package.json the same way `build-info.ts` reads it
 * (fs, not `import`, to stay inside `rootDir: src` — TS6059) — this is
 * static repo metadata, not runtime/env state, so it does not break purity.
 */
const pkg = JSON.parse(
  readFileSync(join(__dirname, '../../../../package.json'), 'utf8'),
) as { version: string };

const versionOperation: ZodOpenApiOperationObject = {
  summary: 'Deployed build info',
  description:
    'Public, unauthenticated endpoint exposing the currently deployed build (ADR-030).',
  responses: {
    '200': {
      description: 'Build info for the currently deployed API instance.',
      content: {
        'application/json': { schema: versionResponseSchema },
      },
    },
  },
};

/**
 * 403 of the free plan window (S14): the month asked for is before the months
 * the free plan sees. Nothing was read or written; Plus sees every month.
 */
const respuesta403MesOculto = {
  description:
    'The account is on the free plan and the month asked for is before the months it sees (the latest ' +
    'month with movements and the ones before it, up to `planGratis.mesesVisibles` of `GET /api/config`). ' +
    '`code` PLAN_PLUS_REQUERIDO. Nothing was read or written; the data stays stored and Plus sees it.',
  content: {
    'application/json': { schema: planPlusRequeridoErrorResponseSchema },
  },
};

const resumenOperation: ZodOpenApiOperationObject = {
  summary: 'Monthly 50/30/20 breakdown',
  description:
    'Authenticated endpoint returning the 50/30/20 budget breakdown for a month (US-015/016). ' +
    'Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).',
  requestParams: {
    query: resumenQuerySchema,
  },
  responses: {
    '403': respuesta403MesOculto,
    '401': respuesta401Protegida,
    '200': {
      description: 'Monthly resumen for the resolved period.',
      content: {
        'application/json': { schema: resumenResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid periodo — either a transport-shape mismatch or a malformed YYYY-MM value (domain-level, PeriodoMes VO).',
    },
  },
};

const lecturaMesOperation: ZodOpenApiOperationObject = {
  summary: 'Month reading for the home screen',
  description:
    'Authenticated endpoint with what the home screen says about a month beyond its 50/30/20 figures (issue #326): ' +
    'the date of the last movement (VIS-04), what is left unspent, how many movements sit in "Desconocido" (MOV-05) ' +
    'and the phrase of the month, worded by the API in money (VIS-03, VIS-17). ' +
    'It resolves `periodo` exactly as `GET /api/resumen`, so both describe the same month for the same request. ' +
    'Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).',
  requestParams: {
    query: resumenQuerySchema,
  },
  responses: {
    '403': respuesta403MesOculto,
    '401': respuesta401Protegida,
    '200': {
      description: 'Month reading for the resolved period.',
      content: {
        'application/json': { schema: lecturaMesResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid periodo — either a transport-shape mismatch or a malformed YYYY-MM value (domain-level, PeriodoMes VO).',
    },
  },
};

const resumenAnualOperation: ZodOpenApiOperationObject = {
  summary: 'Annual 50/30/20 breakdown',
  description:
    'Authenticated endpoint returning the 50/30/20 budget breakdown for all 12 months of a year (US-030). ' +
    'Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).' +
    ' Ordering: `meses` always holds exactly 12 entries, January to December (ascending `periodo`).',
  requestParams: {
    query: resumenAnualQuerySchema,
  },
  responses: {
    '403': respuesta403MesOculto,
    '401': respuesta401Protegida,
    '200': {
      description: 'Annual resumen for the resolved year.',
      content: {
        'application/json': { schema: resumenAnualResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid anio — either a transport-shape mismatch or a malformed/out-of-range value (domain-level).',
    },
  },
};

const exportarMovimientosOperation: ZodOpenApiOperationObject = {
  summary: 'Export every movement as CSV',
  description:
    'Authenticated endpoint (PRI-04). Returns every movement of the user as a CSV download, on ' +
    'every plan: no period and no free-plan window. UTF-8 with BOM, `;` as separator and CRLF ' +
    'line ends. Header row `Fecha;Descripción;Monto;Bloque;Categoría;Origen;Ignorado`: `Fecha` is ' +
    '`YYYY-MM-DD`; `Monto` is an integer of pesos, negative for a debit; `Bloque` is `Necesidades`, ' +
    '`Gustos`, `Ahorro` or `Ingreso`; `Categoría` may be empty; `Origen` is the bank or `Manual`; ' +
    '`Ignorado` is `Sí` or `No`. Ordered by date. A text field that starts like a spreadsheet ' +
    "formula is prefixed with `'`. A user without movements gets only the header. The file name " +
    'comes in `Content-Disposition` as `mirach-movimientos-YYYY-MM-DD.csv`. Requires x-api-key + ' +
    'a valid session (RNF-SEC-006, per-user isolation).',
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: 'The CSV file.',
      headers: {
        'Content-Disposition': {
          description:
            'attachment; filename="mirach-movimientos-YYYY-MM-DD.csv"',
          schema: { type: 'string' },
        },
      },
      content: {
        'text/csv': { schema: z.string() },
      },
    },
  },
};

const movimientosOperation: ZodOpenApiOperationObject = {
  summary: 'Monthly transaction list',
  description:
    'Authenticated endpoint returning the consolidated monthly transaction list (US-014). ' +
    'Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).' +
    ' Ordering: transactions by `fecha` ascending, ties by `id` ascending.',
  requestParams: {
    query: movimientosQuerySchema,
  },
  responses: {
    '403': respuesta403MesOculto,
    '401': respuesta401Protegida,
    '200': {
      description: 'Monthly transaction list for the resolved period.',
      content: {
        'application/json': { schema: movimientosResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid periodo — either a transport-shape mismatch or a malformed YYYY-MM value (domain-level, PeriodoMes VO).',
    },
  },
};

const traspasosSugeridosOperation: ZodOpenApiOperationObject = {
  summary: 'Suggested transfers between own accounts',
  description:
    'Authenticated endpoint (rule 4). Suggests pairs of movements that look like a transfer between ' +
    "the same user's accounts: a charge in one account and a credit of the same amount in ANOTHER " +
    'account, at most 3 calendar days apart, neither ignored nor an overdraft credit nor already in a ' +
    'confirmed transfer. At least one of the two falls in the period. A movement appears in at most one ' +
    'suggestion (smallest date gap first) and a discarded pair is never suggested again. The user ' +
    'confirms with `POST /api/traspasos`. Without the second account imported, nothing is suggested. ' +
    'Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).',
  requestParams: { query: traspasosSugeridosQuerySchema },
  responses: {
    '403': respuesta403MesOculto,
    '401': respuesta401Protegida,
    '200': {
      description: 'Suggested pairs for the resolved period (possibly none).',
      content: {
        'application/json': { schema: traspasosSugeridosResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid periodo (malformed YYYY-MM, domain-level). `code` PERIODO_INVALIDO.',
    },
  },
};

const traspasosCrearOperation: ZodOpenApiOperationObject = {
  summary: 'Confirm a transfer between own accounts',
  description:
    'Authenticated endpoint (rule 4). Confirms that a charge and a credit are one transfer between the ' +
    "user's own accounts: from then on neither movement counts as income or expense in any total " +
    '(summaries, semáforo, bucket details, income), and both are listed with `traspaso: true`. Requires ' +
    'x-api-key + a valid session (RNF-SEC-006, per-user isolation).',
  requestBody: {
    content: { 'application/json': { schema: traspasoParRequestSchema } },
  },
  responses: {
    '401': respuesta401Protegida,
    '201': {
      description: 'Transfer confirmed.',
      content: {
        'application/json': { schema: traspasoCreadoResponseSchema },
      },
    },
    '400': {
      description:
        '`code` BODY_INVALIDO (malformed body) or TRASPASO_INVALIDO (the pair does not meet the criteria: a charge and a credit of the same amount, in different accounts, at most 3 days apart, neither ignored nor an overdraft credit). Nothing was saved.',
    },
    '404': {
      description:
        'Anti-enumeration: a movement does not exist or does not belong to the authenticated user.',
    },
    '409': {
      description:
        '`code` TRASPASO_YA_CONFIRMADO: a movement already belongs to a confirmed transfer.',
    },
  },
};

const traspasosDeshacerOperation: ZodOpenApiOperationObject = {
  summary: 'Undo a transfer between own accounts',
  description:
    'Authenticated endpoint (rule 4). Undoes a confirmed transfer: both movements count again. Requires ' +
    'x-api-key + a valid session (RNF-SEC-006, per-user isolation).',
  requestParams: { path: traspasoPathParamsSchema },
  responses: {
    '401': respuesta401Protegida,
    '204': { description: 'Transfer undone.' },
    '404': {
      description:
        'Anti-enumeration: the transfer does not exist or does not belong to the authenticated user.',
    },
  },
};

const traspasosDescartarOperation: ZodOpenApiOperationObject = {
  summary: 'Discard a suggested transfer',
  description:
    'Authenticated endpoint (rule 4). Remembers a rejected pair (charge + credit): it is never suggested ' +
    'again, while each movement can still appear in a different pair. Idempotent. Requires x-api-key + a ' +
    'valid session (RNF-SEC-006, per-user isolation).',
  requestBody: {
    content: { 'application/json': { schema: traspasoParRequestSchema } },
  },
  responses: {
    '401': respuesta401Protegida,
    '204': { description: 'Pair discarded (also when it already was).' },
    '400': { description: 'Malformed body. `code` BODY_INVALIDO.' },
    '404': {
      description:
        'Anti-enumeration: a movement does not exist or does not belong to the authenticated user.',
    },
  },
};

const bucketsOperation: ZodOpenApiOperationObject = {
  summary: 'Bucket drill-down',
  description:
    'Authenticated endpoint returning the transaction detail for a single spend bucket (US-017). ' +
    'Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).' +
    ' Ordering: transactions by amount descending, then `fecha` ascending, then `id` ascending.',
  requestParams: {
    path: bucketsPathParamsSchema,
    query: bucketsQuerySchema,
  },
  responses: {
    '403': respuesta403MesOculto,
    '401': respuesta401Protegida,
    '200': {
      description: 'Bucket detail for the resolved period.',
      content: {
        'application/json': { schema: bucketsResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid bucket (unrecognized value) or invalid periodo — both domain-level (BucketInvalidoError / PeriodoInvalidoError).',
    },
  },
};

const ingestasOperation: ZodOpenApiOperationObject = {
  summary: 'List ingestas',
  description:
    'Authenticated endpoint returning the per-user ingesta history (US-004/US-018). ' +
    'Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).' +
    ' Ordering: newest first — `fecha` (when the ingesta was created) descending, ties by `id` descending.',
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: 'Ingesta list for the authenticated user.',
      content: {
        'application/json': { schema: ingestasResponseSchema },
      },
    },
  },
};

const ingestaPreviewOperation: ZodOpenApiOperationObject = {
  summary: 'Preview a bank statement (dry run, US-057)',
  description:
    'Authenticated endpoint that detects the bank, validates structure, deduplicates and auto-classifies ' +
    'a bank statement WITHOUT persisting anything (US-057). CANONICAL response: `resumen` + `filas` ' +
    '(ALL rows, no sample cap, with per-row dedup status `esDuplicado` and classification `sugerido`). ' +
    'DEPRECATED fields (removal tracked by US-061): `estructura` (mirror of ' +
    '`resumen.totalFilas`) and `muestra` (first 50 rows in the old 4-field shape) — kept for shipped ' +
    'clients (deployed mobile APK) and clients pending migration. Requires x-api-key + a valid session; ' +
    'dedup is scoped to the calling user (RNF-SEC-006).',
  requestBody: {
    required: true,
    content: {
      'multipart/form-data': { schema: previewIngestaRequestSchema },
    },
  },
  responses: {
    '403': {
      description:
        'The account is on the free plan and the statement is from a bank outside its first banks (IMP-24, `planGratis.bancosMaximos` of GET /api/config). `code` PLAN_PLUS_REQUERIDO. Nothing was persisted and no failed import was recorded: the app offers one of the banks of the account, or the plans.',
      content: {
        'application/json': { schema: planPlusRequeridoErrorResponseSchema },
      },
    },
    '401': respuesta401Protegida,
    '200': {
      description: 'Preview sample computed (not persisted).',
      content: {
        'application/json': { schema: previewIngestaResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid request or file. `code` PDF_PROTEGIDO: the PDF is encrypted and no `password` was sent; PDF_PASSWORD_INCORRECTA: the `password` does not unlock it; SIN_MOVIMIENTOS: the file is valid but holds zero movements; PDF_ESCANEADO: the PDF has no text layer; BANCO_NO_RECONOCIDO: the file does not match any supported bank; CARTOLA_TARJETA_NO_SOPORTADA: the file is a credit card statement, which is not read, and nothing is stored; PDF_EXCEDE_LIMITE: the PDF has more than 50 pages or takes more than 10 seconds to read. Every other cause (missing `file` field, disallowed extension, invalid structure/normalization, unreadable PDF, invalid date range, file over 10 MB) carries `message` only, no `code`. Also: a `password` longer than 500 characters (`message` only).',
      content: {
        'application/json': { schema: ingestaErrorResponseSchema },
      },
    },
    '409': {
      description:
        'The category catalog is available but incomplete (CatalogoIncompletoError): the default ' +
        '"Desconocido" category of a bucket is missing. `code` CATALOGO_INCOMPLETO. Permanent — the ' +
        'file is fine, the account state is not; retrying the same request does not help. Or, when ' +
        'CONSENTS_REQUIRED is on, the user has no statement consent in force: `code` ' +
        'CONSENTIMIENTO_CARTOLAS_REQUERIDO, and the file was not read.',
      content: {
        'application/json': {
          schema: ingestaCatalogoIncompletoResponseSchema,
        },
      },
    },
    '500': {
      description:
        'Defensive: PersistenciaFallidaError while reading the history for dedup — infrastructure fault. Body is `{ message }` without `code`.',
      content: {
        'application/json': { schema: serverErrorResponseSchema },
      },
    },
    '503': {
      description:
        'The classification catalog is unreachable (`code` CATALOGO_NO_DISPONIBLE, issue #778 slice 5a) — transient. Preview rejects rather than showing a degraded suggestion set the commit could never honor.',
      content: {
        'application/json': {
          schema: ingestaCatalogoNoDisponibleResponseSchema,
        },
      },
    },
  },
};

/**
 * `POST /api/ingestas/commit` (US-057, CMT-01..05) — stateless re-upload +
 * edits overlay. The client re-sends the previewed file plus an optional JSON
 * `edits` overlay; the server re-parses, deduplicates, applies the overlay
 * over auto-classification, and persists atomically. Absent/empty edits ⇒
 * pure auto-classify. Never persists on overlay-validation errors
 * (D-03/D-04/D-10 — fail-closed).
 *
 * Supersedes `POST /api/ingestas` (deprecated at US-057, D-14/CA-05).
 */
const ingestaCommitOperation: ZodOpenApiOperationObject = {
  summary:
    'Commit a bank statement import with optional edits overlay (US-057)',
  description:
    'Authenticated endpoint — the second step of the preview → commit flow. ' +
    "Re-parses the same file, deduplicates against the calling user's history, applies the " +
    'optional classification overlay (`edits` JSON text field, ≤256 KB), auto-classifies ' +
    'remaining rows, and persists atomically. New duplicates found at commit time are omitted and ' +
    'counted in `duplicadosOmitidos` (commit never aborts on duplicates, CA-03). ' +
    'Absent/empty `edits` ⇒ pure auto-classify. Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation). ' +
    'Overlay errors (malformed edits, out-of-range rowIndex, cross-tenant categoriaId) return 400 ' +
    'and persist nothing (D-03/D-04/D-10).',
  requestBody: {
    required: true,
    content: {
      'multipart/form-data': { schema: commitIngestaRequestSchema },
    },
  },
  responses: {
    '403': {
      description:
        'The account is on the free plan and the statement is from a bank outside its first banks (IMP-24, `planGratis.bancosMaximos` of GET /api/config). `code` PLAN_PLUS_REQUERIDO. Nothing was persisted and no failed import was recorded: the app offers one of the banks of the account, or the plans.',
      content: {
        'application/json': { schema: planPlusRequeridoErrorResponseSchema },
      },
    },
    '401': respuesta401Protegida,
    '201': {
      description:
        'Import committed and persisted. Response carries per-row bucket + categoriaId.',
      content: {
        'application/json': { schema: commitIngestaResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid request or file. `code` PDF_PROTEGIDO: the PDF is encrypted and no `password` was sent; PDF_PASSWORD_INCORRECTA: the `password` does not unlock it; SIN_MOVIMIENTOS: the file is valid but holds zero movements; PDF_ESCANEADO: the PDF has no text layer; BANCO_NO_RECONOCIDO: the file does not match any supported bank; CARTOLA_TARJETA_NO_SOPORTADA: the file is a credit card statement, which is not read, and nothing is stored; PDF_EXCEDE_LIMITE: the PDF has more than 50 pages or takes more than 10 seconds to read. Every other cause (missing `file` field, disallowed extension, invalid structure/normalization, unreadable PDF, invalid date range, file over 10 MB) carries `message` only, no `code`. Also the overlay errors, `message` only: malformed `edits` (EdicionesInvalidasError), out-of-range `rowIndex` (RowIndexFueraDeRangoError), cross-tenant `categoriaId` (CategoriaFueraDeCatalogoError), `edits` over 256 KB. Nothing is persisted. Amounts are scrubbed from every error message (ADR-013).',
      content: {
        'application/json': { schema: ingestaErrorResponseSchema },
      },
    },
    '409': {
      description:
        'The category catalog is available but incomplete (CatalogoIncompletoError): the default ' +
        '"Desconocido" category of a bucket is missing. `code` CATALOGO_INCOMPLETO. Permanent — the ' +
        'file is fine, the account state is not; retrying the same request does not help. Or, when ' +
        'CONSENTS_REQUIRED is on, the user has no statement consent in force: `code` ' +
        'CONSENTIMIENTO_CARTOLAS_REQUERIDO, and the file was not read.',
      content: {
        'application/json': {
          schema: ingestaCatalogoIncompletoResponseSchema,
        },
      },
    },
    '500': {
      description:
        'Infrastructure fault (DB) — ensure, dedup or persist failure (PersistenciaFallidaError). Body is `{ message }` without `code`. Retryable.',
      content: {
        'application/json': { schema: serverErrorResponseSchema },
      },
    },
    '503': {
      description:
        'The classification catalog is unreachable (`code` CATALOGO_NO_DISPONIBLE, issue #778 slice 5a) — transient, distinct from the permanent 409. Fail-closed: nothing is persisted (D-10); retrying later may succeed.',
      content: {
        'application/json': {
          schema: ingestaCatalogoNoDisponibleResponseSchema,
        },
      },
    },
  },
};

const ingestaDetalleOperation: ZodOpenApiOperationObject = {
  summary: 'One ingesta with its movements',
  description:
    'Authenticated endpoint returning one ingesta of the user, a summary of what it brought in and its movements (#143, IMP-09/IMP-22), ' +
    'so the user can see what a delete would remove. A FALLIDA ingesta answers with no movements. ' +
    'Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).',
  requestParams: {
    path: ingestaDeletePathParamsSchema,
  },
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: 'The ingesta, its summary and its movements.',
      content: {
        'application/json': { schema: ingestaDetalleResponseSchema },
      },
    },
    '404': {
      description:
        'Anti-enumeration: the ingesta does not exist or does not belong to the authenticated user.',
    },
  },
};

const ingestaDeleteOperation: ZodOpenApiOperationObject = {
  summary: 'Delete an ingesta',
  description:
    'Authenticated endpoint that cascade-deletes an ingesta and its transactions (US-018, ING-01/ING-02). ' +
    'Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).',
  requestParams: {
    path: ingestaDeletePathParamsSchema,
  },
  responses: {
    '401': respuesta401Protegida,
    '204': {
      description: 'Ingesta deleted. No response body.',
    },
    '404': {
      description:
        'Anti-enumeration: the ingesta does not exist or does not belong to the authenticated user.',
    },
  },
};

const authMeOperation: ZodOpenApiOperationObject = {
  summary: 'Current session identity',
  description:
    'Authenticated endpoint returning the identity of the current session (AUTH-09). ' +
    'Requires x-api-key + a valid session.',
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: 'Identity of the authenticated session.',
      content: {
        'application/json': { schema: authMeResponseSchema },
      },
    },
  },
};

/**
 * `POST /api/auth/login` (AUTH-01) — CONTRACT-ONLY (openapi-contract-express
 * Phase 10.2b, writes/sensitive group): documents the request/response
 * shapes, but `registrarAuthPublic` (`routes/auth.routes.ts`) is left
 * UNCHANGED — no `.safeParse()` boundary validation is wired in, to preserve
 * the exact existing auth behavior on this sensitive endpoint.
 */
const authLoginOperation: ZodOpenApiOperationObject = {
  summary: 'Authenticate with email and password',
  description:
    'Public endpoint (requires x-api-key only, session-public — no prior session needed) that ' +
    'authenticates a user and returns a session token (AUTH-01). Sets the `md_session` cookie ' +
    '(Set-Cookie) in addition to the JSON body.',
  requestBody: {
    content: {
      'application/json': { schema: authLoginRequestSchema },
    },
  },
  responses: {
    '401': respuesta401Credenciales,
    '200': {
      description: 'Authentication succeeded.',
      content: {
        'application/json': { schema: authLoginResponseSchema },
      },
    },
    '429': {
      description:
        'Rate-limited: too many failed login attempts from this IP/email combination.',
    },
  },
};

/**
 * `POST /api/auth/logout` (AUTH-01) — CONTRACT-ONLY, same as login. No
 * request body, no response body (`registrarAuthPublic` always responds
 * `204 No Content`, even for an already-invalid/missing token — logout is
 * deliberately robust and never fails the caller).
 */
const authLogoutOperation: ZodOpenApiOperationObject = {
  summary: 'End the current session',
  description:
    'Public endpoint (requires x-api-key only, session-public) that invalidates the current ' +
    'session token (if any) and clears the `md_session` cookie. Always succeeds — an already ' +
    'missing or invalid token does not produce an error.',
  responses: {
    '401': respuesta401SoloApiKey,
    '204': {
      description: 'Session ended (or was already absent). No response body.',
    },
  },
};

/**
 * `GET /api/auth/capabilities` (AC-10, auth-google-login / auth-google-login-mobile
 * design §8/D7) — session-public, api-key required, ALWAYS mounted
 * regardless of either Google login gate's activation state. No query/path
 * params — the answer comes entirely from `container.googleAuth !==
 * undefined` (web) and `container.googleAuthMobile !== undefined` (mobile),
 * two independently computed flags.
 */
const authCapabilitiesOperation: ZodOpenApiOperationObject = {
  summary: 'Discover which login methods (Google web/mobile, Apple) are active',
  description:
    'Public endpoint (requires x-api-key only, session-public — no prior session needed), always ' +
    'mounted regardless of whether GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET (web) or ' +
    'GOOGLE_CLIENT_ID_ANDROID/GOOGLE_CLIENT_ID_IOS (mobile) are configured (AC-10). Each client reads its own field ' +
    '(googleLoginEnabled or googleLoginMobileEnabled) before rendering its own Google-login affordance; ' +
    'appleLoginEnabled reports whether APPLE_BUNDLE_ID is configured (Sign in with Apple).',
  responses: {
    '401': respuesta401SoloApiKey,
    '200': {
      description: 'Current activation state of Google and Apple login.',
      content: {
        'application/json': { schema: authCapabilitiesResponseSchema },
      },
    },
  },
};

/**
 * `GET /api/auth/google` (AUTH-11, auth-google-login Slice C2) — initiates
 * the OIDC round trip. Non-JSON, redirect-shaped contract:
 * no response body on any outcome, the transient state
 * travels via the `md_oauth` cookie (design §3), never in the response body.
 * `404` when the feature is inactive (AUTH-16 — same activation gate as
 * `authCapabilitiesOperation` reports).
 */
const authGoogleInitiateOperation: ZodOpenApiOperationObject = {
  summary: 'Start Google sign-in',
  description:
    'Public endpoint (requires x-api-key only, session-public) that starts the OIDC Authorization ' +
    'Code + PKCE round trip with Google (AUTH-11). Must be reached via a true top-level browser ' +
    'navigation — see AUTH-17. Sets the short-lived `md_oauth` cookie (state/nonce/PKCE) and ' +
    'redirects to Google. 404 when Google login is not active (AUTH-16) — see GET /api/auth/capabilities.',
  responses: {
    '401': respuesta401SoloApiKey,
    '302': {
      description: "Redirects to Google's OAuth 2.0 authorization endpoint.",
      headers: {
        Location: {
          description: "Google's authorization URL.",
          schema: { type: 'string' },
        },
      },
    },
    '403': {
      description:
        'Rejected: request is not a top-level navigation (anti-embed Fetch-Metadata guard).',
    },
    '404': {
      description:
        'Google login is not active — GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET are not both configured (AUTH-16).',
    },
    '429': {
      description:
        'Rate-limited: too many Google login attempts from this IP (budget shared with the callback, design §6.4).',
    },
  },
};

/**
 * `GET /api/auth/google/callback` (AUTH-12..15, Slice C2; signup-on-first-login
 * per ADR-041) — the OIDC redirect target. `302` documents BOTH outcomes on
 * purpose (design §10): documenting that success and every failure cause
 * share the exact same response shape IS the AUTH-15 anti-enumeration
 * contract, not an omission.
 */
const authGoogleCallbackOperation: ZodOpenApiOperationObject = {
  summary: 'Complete Google sign-in',
  description:
    "Public endpoint (requires x-api-key only, session-public) — Google's redirect target after " +
    'consent. Validates `state` against the `md_oauth` cookie and the `id_token` (signature/iss/aud/' +
    'exp/nonce) before any identity resolution (AUTH-12), then resolves the identity — matching an ' +
    'existing user by googleSub or email, or CREATING a new passwordless account on first verified ' +
    'login (signup-on-first-login, ADR-041) — and issues a session equivalent to password login ' +
    '(AUTH-13). Every failure cause — bad state, bad token, unverified email, a lost account-creation ' +
    'race, an unexpected infra fault — produces the identical 302 redirect (AUTH-15): this contract ' +
    'intentionally does not distinguish them, including whether the session belongs to a pre-existing ' +
    'or a just-created account. ' +
    'DUAL MODE (US-041, VINC041-02/03): when `md_oauth` carries a signed `link` marker (set by ' +
    'POST /api/perfil/google/vincular), this same endpoint completes an EXPLICIT LINK instead of a ' +
    "login/signup — it binds a Google identity to the CALLER's own account, issues NO new session, " +
    'never creates an account, and redirects to `/configuracion?google=vinculado` on success or ' +
    '`/configuracion?google=error` on a modelled failure. A `link` marker that fails its integrity ' +
    'check rejects the WHOLE callback to the generic `/login?error=google` — it never falls back to ' +
    'the login/signup path.',
  responses: {
    '401': respuesta401SoloApiKey,
    '302': {
      description:
        'Success: sets `md_session` and redirects to "/". Failure (any cause): redirects to ' +
        '"/login?error=google" with no session — see AUTH-15.',
      headers: {
        Location: {
          description: '"/" on success, "/login?error=google" on any failure.',
          schema: { type: 'string' },
        },
      },
    },
    '403': {
      description:
        'Rejected: request is not a top-level navigation (same Fetch-Metadata guard as initiate, design §3).',
    },
    '404': {
      description:
        'Google login is not active — GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET are not both configured (AUTH-16).',
    },
    '429': {
      description:
        'Rate-limited: too many Google login attempts from this IP (budget shared with initiate, design §6.4).',
    },
  },
};

/**
 * `POST /api/auth/google/token` (AUTH-19..24, ADR-035 M1, design §6;
 * signup-on-first-login per ADR-041, shared with the web callback) —
 * session-public, api-key required (AC-11). Mobile-only, native `id_token`
 * verification — reuses `authLoginResponseSchema` VERBATIM for the 200
 * response, so the document *proves* the body is identical to
 * `POST /api/auth/login` rather than asserting it in prose (design §6.2).
 * `404` when the mobile activation gate is off (`GOOGLE_CLIENT_ID_ANDROID`
 * absent, AUTH-22) — independent of the web Google login gate.
 */
const authGoogleTokenOperation: ZodOpenApiOperationObject = {
  summary: 'Authenticate with a native Google id_token (mobile)',
  description:
    'Public endpoint (requires x-api-key only, session-public — no prior session needed) that ' +
    'verifies a device-obtained Google id_token (AUTH-19) and resolves the identity — matching an ' +
    'existing user by googleSub or email, or CREATING a new passwordless account on first verified ' +
    'login (signup-on-first-login, ADR-041, same use case as the web callback) — issuing a session ' +
    'identical in shape to POST /api/auth/login (AUTH-20) for BOTH outcomes; the response never ' +
    'reveals whether the account is pre-existing or just-created. Every failure cause — invalid/' +
    'expired/wrong-audience token, unverified email, an email already linked to a ' +
    'different googleSub, or a lost account-creation race — produces the ' +
    'identical 401 body used by POST /api/auth/login (AUTH-21, anti-enumeration); a well-formed JSON body with ' +
    'an invalid shape takes that same 401, while a syntactically malformed JSON body never reaches the handler ' +
    '(the shared body parser rejects it and the shared error handler answers 400 BODY_INVALIDO). If Google cannot be reached or an internal dependency fails, the answer is 503 SERVICIO_NO_DISPONIBLE: that says nothing about the credential and is retryable. No Set-Cookie: ' +
    'mobile uses Bearer + SecureStore. A successful login of a PRE-EXISTING user releases this ' +
    "endpoint's own IP rate-limit budget; a successful SIGNUP never does (mass-signup defense, ADR-041 " +
    'Consecuencias) — the budget still caps the rate of new accounts from a single IP. 404 when ' +
    "neither GOOGLE_CLIENT_ID_ANDROID nor GOOGLE_CLIENT_ID_IOS is configured (AUTH-22) — independent of GET /api/auth/google's " +
    'activation gate. A signup with malformed or incomplete `versionTerminos`/`versionPrivacidad`, or with neither of them while CONSENTS_REQUIRED is on, takes that same 401 and creates nothing; an existing account never needs them.',
  requestBody: {
    content: {
      'application/json': { schema: authGoogleTokenRequestSchema },
    },
  },
  responses: {
    '401': respuesta401Credenciales,
    '200': {
      description:
        'Authentication succeeded — identical shape to POST /api/auth/login.',
      content: {
        'application/json': { schema: authLoginResponseSchema },
      },
    },
    '404': {
      description:
        'Google login mobile is not active — neither GOOGLE_CLIENT_ID_ANDROID nor GOOGLE_CLIENT_ID_IOS is configured (AUTH-22).',
    },
    '429': {
      description:
        'Rate-limited: too many attempts from this IP (own budget, distinct from /auth/login and ' +
        'GET /api/auth/google, design §6.4).',
    },
    '400': {
      description: 'Syntactically malformed JSON (BODY_INVALIDO).',
      content: {
        'application/json': { schema: bodyInvalidoResponseSchema },
      },
    },
    '503': {
      description:
        'The identity could not be checked: the provider is unreachable or an internal dependency failed (SERVICIO_NO_DISPONIBLE). Retryable.',
      content: {
        'application/json': { schema: servicioNoDisponibleResponseSchema },
      },
    },
  },
};

/**
 * `POST /api/auth/apple/token` — Sign in with Apple, native identity token.
 * Session-public, api-key required. Reuses `authLoginResponseSchema` VERBATIM
 * for the 200 response (Bearer, no cookie). `404` when `APPLE_BUNDLE_ID` is
 * not configured — independent of the Google gates.
 */
const authAppleTokenOperation: ZodOpenApiOperationObject = {
  summary: 'Authenticate with a native Apple identity token (mobile)',
  description:
    'Public endpoint (requires x-api-key only, session-public — no prior session needed) that ' +
    "verifies an Apple identity token (RS256 signature against Apple's JWKS, iss, aud = the app's " +
    'bundle ID, exp) and its nonce: the app sends the RAW nonce and passes its SHA-256 (hex) to Apple; ' +
    "the server hashes the raw value and compares it with the token's nonce claim. The identity is " +
    "the token's `sub`, never the email: an existing user is matched by appleSub; otherwise a " +
    'VERIFIED, non-private-relay email may link to an existing account (unless that account already ' +
    'has a different appleSub); otherwise a new passwordless account is created (signup-on-first-login). ' +
    'Apple delivers the email and the name only on the FIRST authorization and only if the app requested ' +
    'the email scope — the name travels in `nombre` (it is not in the token); a NEW user arriving without ' +
    'an email is rejected. The 200 body is identical for login and signup and never reveals which one ' +
    'happened. Every failure cause — well-formed JSON with an invalid body, invalid/expired/wrong-audience token, nonce mismatch, ' +
    'unverified or missing email, an email linked to a different appleSub, or a lost creation race — ' +
    'produces the identical 401 body used by POST /api/auth/login (anti-enumeration). ' +
    'No Set-Cookie: mobile uses Bearer + SecureStore. A successful login of a PRE-EXISTING user releases ' +
    "this endpoint's own IP rate-limit budget; a successful signup never does. 404 when APPLE_BUNDLE_ID " +
    'is not configured. A syntactically malformed JSON body never reaches the handler: the shared body ' +
    'parser rejects it and the shared error handler answers 400 BODY_INVALIDO, not this 401. If Apple ' +
    'cannot be reached or an internal dependency fails, the answer is 503 SERVICIO_NO_DISPONIBLE: that ' +
    'says nothing about the credential and is retryable. ' +
    'A signup with malformed or incomplete `versionTerminos`/`versionPrivacidad`, or with neither of them while CONSENTS_REQUIRED is on, takes that same 401 and creates nothing; an existing account never needs them.',
  requestBody: {
    content: {
      'application/json': { schema: authAppleTokenRequestSchema },
    },
  },
  responses: {
    '401': respuesta401Credenciales,
    '200': {
      description:
        'Authentication succeeded — identical shape to POST /api/auth/login.',
      content: {
        'application/json': { schema: authLoginResponseSchema },
      },
    },
    '404': {
      description:
        'Sign in with Apple is not active — APPLE_BUNDLE_ID is not configured.',
    },
    '429': {
      description:
        'Rate-limited: too many attempts from this IP (own budget, distinct from the other auth endpoints).',
    },
    '400': {
      description: 'Syntactically malformed JSON (BODY_INVALIDO).',
      content: {
        'application/json': { schema: bodyInvalidoResponseSchema },
      },
    },
    '503': {
      description:
        'The identity could not be checked: the provider is unreachable or an internal dependency failed (SERVICIO_NO_DISPONIBLE). Retryable.',
      content: {
        'application/json': { schema: servicioNoDisponibleResponseSchema },
      },
    },
  },
};

/**
 * `PATCH /api/transacciones/:id/categoria` (US-013 S4) — CONTRACT-ONLY
 * (openapi-contract-express Phase 10.2b, writes/sensitive group): documents
 * the request/response shapes, but `registrarTransacciones`
 * (`routes/transacciones.routes.ts`) is left UNCHANGED — no `.safeParse()`
 * boundary validation is wired in, to preserve the exact existing
 * reclassification behavior on this sensitive endpoint.
 */
/** `PATCH /api/transacciones/:id/ignorado` (MOV-04). */
const transaccionesIgnoradoOperation: ZodOpenApiOperationObject = {
  summary: 'Mark or unmark a movement as ignored',
  description:
    'Authenticated endpoint (MOV-04). An ignored movement stays in the movement lists with ' +
    '`ignorado: true` but counts in no total or percentage: the monthly summary and semáforo, ' +
    'the annual summary, the bucket detail and the income total. An ignored income no longer ' +
    'adds to the detected income base; a declared income is unaffected. Any movement can be ' +
    'marked, imported or manual. Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).',
  requestParams: {
    path: transaccionesCategoriaPathParamsSchema,
  },
  requestBody: {
    content: {
      'application/json': { schema: transaccionesIgnoradoRequestSchema },
    },
  },
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: 'Flag saved.',
      content: {
        'application/json': { schema: transaccionesIgnoradoResponseSchema },
      },
    },
    '400': {
      description:
        '`ignorado` is missing or not a boolean; nothing was saved. `code` BODY_INVALIDO.',
    },
    '404': {
      description:
        'Anti-enumeration: the transaction does not exist or does not belong to the authenticated user.',
    },
  },
};

const transaccionesCategoriaOperation: ZodOpenApiOperationObject = {
  summary: 'Reclassify a transaction',
  description:
    'Authenticated endpoint that manually reassigns a transaction to a category (and its derived ' +
    'bucket) (US-013 S4). With `aplicarAParecidos` (CLA-03), the same transaction also creates the ' +
    'suggested pattern in that category (or moves the existing one there, CLA-17) and moves the similar ' +
    'movements of `periodo`; `movidos` counts them (0 without the option). Requires x-api-key + a valid ' +
    'session (RNF-SEC-006, per-user isolation).',
  requestParams: {
    path: transaccionesCategoriaPathParamsSchema,
  },
  requestBody: {
    content: {
      'application/json': { schema: transaccionesCategoriaRequestSchema },
    },
  },
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: 'Transaction reclassified.',
      content: {
        'application/json': { schema: transaccionesCategoriaResponseSchema },
      },
    },
    '400': {
      description:
        "Invalid categoriaId — the given id does not resolve against the caller's own catalog, " +
        'or belongs to another user (scrubbed, CategoriaDesconocidaError; ADR-037 — the closed ' +
        'enum gate is retired; ADR-042 — the contract identifies the categoria by id, not name). With ' +
        'aplicarAParecidos also: a malformed aplicarAParecidos (`BODY_INVALIDO`), no suggested text for ' +
        'the glosa (`PATRON_INVALIDO`) or an invalid periodo (`PERIODO_INVALIDO`).',
    },
    '403': {
      description:
        'With aplicarAParecidos: the category is a protected system category, which accepts no ' +
        'patterns (CLA-18), `code` CATEGORIA_INTERNA; or the account is on the free plan and the periodo ' +
        'is before the months it sees (S14), `code` PLAN_PLUS_REQUERIDO.',
      content: {
        'application/json': { schema: catalogoProhibidoErrorResponseSchema },
      },
    },
    '503': {
      description:
        'With aplicarAParecidos: the classification catalog could not be read; nothing was saved. ' +
        '`code` CATALOGO_NO_DISPONIBLE.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
    '404': {
      description:
        'Anti-enumeration: the transaction does not exist or does not belong to the authenticated user.',
    },
  },
};

/**
 * `GET /api/transacciones/{id}/parecidos` (CLA-03, S6) — read only.
 */
const transaccionesParecidosOperation: ZodOpenApiOperationObject = {
  summary: 'Suggest a pattern from a transaction',
  description:
    'Authenticated, read-only endpoint (CLA-03): the CONTAINS text suggested from the glosa of the ' +
    'transaction, how many OTHER movements of the periodo would move to `categoriaId` with it (incomes, ' +
    'movements changed by hand and movements already there excluded), and the pattern that already ' +
    'holds the text, if any (CLA-17). `patron` is null when there is nothing to offer. Requires ' +
    'x-api-key + a valid session.',
  requestParams: {
    path: transaccionesCategoriaPathParamsSchema,
    query: transaccionesParecidosQuerySchema,
  },
  responses: {
    '403': respuesta403MesOculto,
    '401': respuesta401Protegida,
    '200': {
      description: 'Suggestion for the resolved periodo.',
      content: {
        'application/json': { schema: transaccionesParecidosResponseSchema },
      },
    },
    '400': {
      description:
        'Missing categoriaId (`PARAMETROS_INVALIDOS`) or an invalid periodo (`PERIODO_INVALIDO`).',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
    '404': {
      description:
        'Anti-enumeration: the transaction (`TRANSACCION_NO_ENCONTRADA`) or the category ' +
        '(`CATEGORIA_NO_ENCONTRADA`) does not exist or does not belong to the authenticated user.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
    '503': {
      description:
        'The classification catalog could not be read; retry later. `code` CATALOGO_NO_DISPONIBLE.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
  },
};

/**
 * Response schema for `POST /api/transacciones/reevaluar` 200.
 *
 * Mirrors `ReevaluarCategoriasResponseDto` — plain counts only, never
 * per-transaction ids/descriptions/amounts (ADR-013).
 */
const reevaluarCategoriasResponseSchema = z
  .object({
    transaccionesEvaluadas: z
      .number()
      .describe(
        'Total transactions belonging to the caller that were evaluated.',
      ),
    transaccionesActualizadas: z
      .number()
      .describe(
        'Rows whose categoria/bucket actually changed and were written. ' +
          'Rows where no pattern matched are left untouched ' +
          'and never counted here.',
      ),
  })
  .meta({
    id: 'ReevaluarCategoriasResponse',
    description:
      'POST /api/transacciones/reevaluar 200 — reevaluation outcome counts.',
  });

/**
 * `POST /api/transacciones/reevaluar` — re-runs the caller's classification
 * patterns against ALL of their persisted transactions (categorized or not,
 * no period filter). No request body.
 *
 * Per-row semantics (critical): a determined classification (a pattern
 * matched, or the Ingreso rule applied) OVERWRITES whatever categoria/bucket
 * the row had before. A row where no pattern matched is left EXACTLY as it
 * was — never cleared. Without this distinction, an incomplete pattern
 * catalog would silently wipe every row it doesn't cover.
 */
const reevaluarCategoriasOperation: ZodOpenApiOperationObject = {
  summary: "Re-run the caller's classification patterns over all transactions",
  description:
    "Authenticated endpoint that re-runs CategorizarTransaccionUseCase with the caller's CURRENT " +
    'pattern catalog against ALL of their persisted transactions — categorized or not, no period ' +
    'filter. A determined classification (a matched pattern, or the Ingreso rule) overwrites the ' +
    'existing categoria/bucket. A row where no pattern matched is left ' +
    'exactly as it is — never cleared. Rows whose determined classification already matches their ' +
    'current value are not re-written (transaccionesActualizadas counts real changes only). ' +
    'Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).',
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: 'Reevaluation completed.',
      content: {
        'application/json': { schema: reevaluarCategoriasResponseSchema },
      },
    },
    '500': {
      description:
        "Infrastructure fault — the caller's pattern catalog could not be loaded, or the batched " +
        'write of reassignments failed (CategorizacionFallidaError). Retryable.',
    },
  },
};

/**
 * `GET`/`POST /api/categorias`, `PATCH`/`DELETE /api/categorias/{id}` (US-038,
 * CAT038-01…04/07) — the 4 catalog paths that carry the machine-readable
 * `code` (design.md Q2/§7.3, `CatalogoErrorResponse`). Boundary-validated
 * with `.safeParse()` (D-09) — unlike the pre-existing operations above,
 * which stay contract-only.
 */
const categoriasListOperation: ZodOpenApiOperationObject = {
  summary: "List the caller's category catalog",
  description:
    "Authenticated endpoint returning the caller's own categories with their nested classification " +
    'patterns and an all-history `transaccionesCount` per category — the caller-scoped impact ' +
    'preview for a destructive delete (US-038, CAT038-02; US-039, CAT039-01). Requires x-api-key + ' +
    'a valid session (RNF-SEC-006, per-user isolation).' +
    " Ordering: categories by `nombre` ascending (es-CL collation, independent of the database), ties by `id` ascending; each category's nested `patrones` by `prioridad` ascending, then `patron`, then `id`.",
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: "The caller's full catalog.",
      content: {
        'application/json': { schema: catalogoResponseSchema },
      },
    },
  },
};

const categoriasCreateOperation: ZodOpenApiOperationObject = {
  summary: 'Create a category',
  description:
    'Authenticated endpoint that creates a category owned by the caller (US-038, CAT038-01), ' +
    'optionally with its classification patrones created atomically in the same call (CAT038-10/11) — ' +
    'when `patrones` is omitted or empty, the contract is byte-identical to the pre-existing behavior. ' +
    'Requires x-api-key + a valid session.',
  requestBody: {
    content: {
      'application/json': { schema: categoriaCreateRequestSchema },
    },
  },
  responses: {
    '403': {
      description:
        'The account is on the free plan and this function is Plus (PLA-01). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written.',
      content: {
        'application/json': { schema: planPlusRequeridoErrorResponseSchema },
      },
    },
    '401': respuesta401Protegida,
    '201': {
      description:
        'Category created, with its created patrones (if any) nested.',
      content: {
        'application/json': { schema: categoriaResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid nombre/bucket, a malformed request body, or a nested patrón that failed ' +
        'validation (CAT038-11) — in the latter case the body carries `indice`, the zero-based ' +
        'position of the offending entry within the submitted `patrones` array.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
    '409': {
      description:
        'A category with that nombre already exists for this user (case-insensitive), or a ' +
        'nested patrón collides with one already owned by the caller or with another entry in ' +
        'the same submitted `patrones` array (CAT038-11) — the latter case carries `indice`.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
  },
};

const categoriasUpdateOperation: ZodOpenApiOperationObject = {
  summary: 'Rename and/or re-bucket a category',
  description:
    'Authenticated endpoint that partially updates a category (US-038, CAT038-03). At least one of ' +
    '`nombre`/`bucket` MUST be present. When `bucket` actually changes, every historical Transaccion ' +
    'pointing at the category is re-stamped atomically. Requires x-api-key + a valid session.',
  requestParams: {
    path: categoriaIdPathParamsSchema,
  },
  requestBody: {
    content: {
      'application/json': { schema: categoriaUpdateRequestSchema },
    },
  },
  responses: {
    '403': {
      description:
        'Or the account is on the free plan: managing categories and patterns is Plus (CLA-09), `code` PLAN_PLUS_REQUERIDO, checked before anything else. ' +
        'The category is a protected system category (`esInterna: true`, the per-bucket "Desconocido"): ' +
        'it cannot be renamed, re-bucketed or deleted. `code` CATEGORIA_INTERNA.',
      content: {
        'application/json': { schema: catalogoProhibidoErrorResponseSchema },
      },
    },
    '401': respuesta401Protegida,
    '200': {
      description: 'Category updated.',
      content: {
        'application/json': { schema: categoriaResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid nombre/bucket, an empty body, or a malformed request body.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
    '404': {
      description:
        'Anti-enumeration: the category does not exist or does not belong to the authenticated user.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
    '409': {
      description:
        'A category with that nombre already exists for this user (case-insensitive).',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
  },
};

const categoriasDeleteOperation: ZodOpenApiOperationObject = {
  summary: 'Delete a category',
  description:
    'Authenticated endpoint that deletes a category and cascades its patterns, atomically (US-038, ' +
    'CAT038-04 as modified by US-039). The delete always succeeds for a category owned by the ' +
    'caller, whether it is referenced by transactions or not. Every Transaccion that referenced the ' +
    'deleted category survives with categoriaId: null and its original bucketId unchanged — no ' +
    'money moves between buckets. Requires x-api-key + a valid session.',
  requestParams: {
    path: categoriaIdPathParamsSchema,
  },
  responses: {
    '403': {
      description:
        'Or the account is on the free plan: managing categories and patterns is Plus (CLA-09), `code` PLAN_PLUS_REQUERIDO, checked before anything else. ' +
        'The category is a protected system category (`esInterna: true`, the per-bucket "Desconocido"): ' +
        'it cannot be renamed, re-bucketed or deleted. `code` CATEGORIA_INTERNA.',
      content: {
        'application/json': { schema: catalogoProhibidoErrorResponseSchema },
      },
    },
    '401': respuesta401Protegida,
    '204': {
      description: 'Category (and its patterns) deleted. No response body.',
    },
    '404': {
      description:
        'Anti-enumeration: the category does not exist or does not belong to the authenticated user.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
  },
};

const patronesCreateOperation: ZodOpenApiOperationObject = {
  summary: 'Create a classification pattern',
  description:
    "Authenticated endpoint that creates a classification pattern under one of the caller's own " +
    'categories (US-038, CAT038-05/06). With `moverDelPeriodo` (CLA-15), saving the pattern and moving the ' +
    'coinciding movements of that financial month happen in one transaction: moved movements get the ' +
    'category and its bucket and stay pattern-classified; movements changed by hand never move. Without it ' +
    'nothing moves and `movidos` is 0. Requires x-api-key + a valid session.',
  requestBody: {
    content: {
      'application/json': { schema: patronCreateRequestSchema },
    },
  },
  responses: {
    '401': respuesta401Protegida,
    '201': {
      description: 'Pattern created, with the count of moved movements.',
      content: {
        'application/json': { schema: patronCreateResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid patron/matchType/prioridad, an invalid REGEX (write-time compile check), an invalid ' +
        'moverDelPeriodo (`PERIODO_INVALIDO`), or a malformed request body.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
    '403': {
      description:
        'Or the account is on the free plan: managing categories and patterns is Plus (CLA-09), `code` PLAN_PLUS_REQUERIDO, checked before anything else. ' +
        'The category is a protected system category (`esInterna: true`, the per-bucket "Desconocido"), ' +
        'which accepts no patterns (CLA-18). `code` CATEGORIA_INTERNA.',
      content: {
        'application/json': { schema: catalogoProhibidoErrorResponseSchema },
      },
    },
    '404': {
      description:
        'Anti-enumeration: categoriaId does not exist or does not belong to the authenticated user.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
    '409': {
      description:
        'A pattern with that text already exists for this user (case- and accent-insensitive, CLA-17). ' +
        '`existente` names it with its category and bucket.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
    '503': {
      description:
        'With moverDelPeriodo: the classification catalog could not be read; nothing was saved. ' +
        '`code` CATALOGO_NO_DISPONIBLE.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
  },
};

const patronesVistaPreviaOperation: ZodOpenApiOperationObject = {
  summary: 'Preview a classification pattern',
  description:
    'Authenticated, read-only endpoint (CLA-15): for a candidate CONTAINS text, a target category and a ' +
    'financial month, lists the movements the pattern would move — the engine (longest wins, then oldest; ' +
    'accent-insensitive) would pick it — and the pattern that already holds the text, if any (CLA-17). ' +
    'Incomes, movements changed by hand and movements already in the category are excluded. Nothing is written. ' +
    'Requires x-api-key + a valid session.',
  requestBody: {
    content: {
      'application/json': { schema: patronVistaPreviaRequestSchema },
    },
  },
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: 'Preview of the candidate pattern for the resolved periodo.',
      content: {
        'application/json': { schema: patronVistaPreviaResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid patron (`PATRON_INVALIDO`), invalid periodo (`PERIODO_INVALIDO`) or a malformed body ' +
        '(`BODY_INVALIDO`).',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
    '403': {
      description:
        'Or the account is on the free plan: managing categories and patterns is Plus (CLA-09), `code` PLAN_PLUS_REQUERIDO, checked before anything else. ' +
        'The category is a protected system category, which accepts no patterns (CLA-18). `code` CATEGORIA_INTERNA.',
      content: {
        'application/json': { schema: catalogoProhibidoErrorResponseSchema },
      },
    },
    '404': {
      description:
        'Anti-enumeration: categoriaId does not exist or does not belong to the authenticated user.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
    '503': {
      description:
        'The classification catalog could not be read; retry later. `code` CATALOGO_NO_DISPONIBLE.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
  },
};

const patronesUpdateOperation: ZodOpenApiOperationObject = {
  summary: 'Update a classification pattern',
  description:
    'Authenticated endpoint that partially updates a pattern (US-038, CAT038-05). `categoriaId` moves ' +
    "the pattern to another of the caller's categories (CLA-17); it keeps its id and creation date. " +
    'Moving a pattern does not move movements. Requires x-api-key + a valid session.',
  requestParams: {
    path: patronIdPathParamsSchema,
  },
  requestBody: {
    content: {
      'application/json': { schema: patronUpdateRequestSchema },
    },
  },
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: 'Pattern updated.',
      content: {
        'application/json': { schema: patronResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid patron/matchType/prioridad, an invalid REGEX, an empty body, or a malformed request body.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
    '403': {
      description:
        'Or the account is on the free plan: managing categories and patterns is Plus (CLA-09), `code` PLAN_PLUS_REQUERIDO, checked before anything else. ' +
        'The target categoriaId is a protected system category, which accepts no patterns (CLA-18). ' +
        '`code` CATEGORIA_INTERNA.',
      content: {
        'application/json': { schema: catalogoProhibidoErrorResponseSchema },
      },
    },
    '404': {
      description:
        'Anti-enumeration: the pattern (`PATRON_NO_ENCONTRADO`) or the target categoriaId ' +
        '(`CATEGORIA_NO_ENCONTRADA`) does not exist or does not belong to the authenticated user.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
    '409': {
      description:
        'A pattern with that text already exists for this user (case- and accent-insensitive, CLA-17). ' +
        '`existente` names it with its category and bucket.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
  },
};

const patronesDeleteOperation: ZodOpenApiOperationObject = {
  summary: 'Delete a classification pattern',
  description:
    'Authenticated endpoint that deletes a pattern (US-038, CAT038-05/07). Requires x-api-key + a ' +
    'valid session.',
  requestParams: {
    path: patronIdPathParamsSchema,
  },
  responses: {
    '403': {
      description:
        'The account is on the free plan and this function is Plus (PLA-01). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written.',
      content: {
        'application/json': { schema: planPlusRequeridoErrorResponseSchema },
      },
    },
    '401': respuesta401Protegida,
    '204': {
      description: 'Pattern deleted. No response body.',
    },
    '404': {
      description:
        'Anti-enumeration: the pattern does not exist or does not belong to the authenticated user.',
      content: {
        'application/json': { schema: catalogoErrorResponseSchema },
      },
    },
  },
};

/**
 * `PATCH /api/perfil` (US-040, design.md §5.5) — updates the caller's own
 * `nombre` and/or `email`. Boundary-validated with `.safeParse()` (D-09,
 * `perfil.routes.ts`). Reuses `authMeResponseSchema` VERBATIM for the `200`
 * — one identity `$ref`, one generated client type shared with
 * `GET /api/auth/me` (design.md Q2).
 */
const perfilUpdateOperation: ZodOpenApiOperationObject = {
  summary: 'Update the current user profile (nombre and/or email)',
  description:
    "Authenticated endpoint that updates the caller's own nombre and/or email (US-040, " +
    'PERF040-01/02/03/04/07). `passwordActual` is REQUIRED whenever `email` is present. On an email ' +
    'change the ciphertext and blind index are rewritten together in one atomic update, so login ' +
    'keeps working with the NEW address and stops working with the old one. A wrong `passwordActual` ' +
    'and an email already claimed by another account return the SAME generic 403 PERFIL_RECHAZADO ' +
    '(anti-enumeration) — 403, never 401: 401 is reserved for an invalid session. Requires ' +
    'x-api-key + a valid session.',
  requestBody: {
    content: { 'application/json': { schema: perfilUpdateRequestSchema } },
  },
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: 'Profile updated; the full updated identity is returned.',
      content: { 'application/json': { schema: authMeResponseSchema } },
    },
    '400': {
      description: 'Malformed body, or an invalid nombre/email.',
      content: { 'application/json': { schema: perfilErrorResponseSchema } },
    },
    '403': {
      description: 'Wrong current password, or the email is already in use.',
      content: { 'application/json': { schema: perfilErrorResponseSchema } },
    },
  },
};

/**
 * `GET /api/perfil/presupuesto` (#110, ADR-005 §7) — the caller's budget
 * profile. Never 404: a user who never chose one has 50/30/20.
 */
const perfilPresupuestoGetOperation: ZodOpenApiOperationObject = {
  summary: "Get the current user's budget profile",
  description:
    "Authenticated endpoint that returns the caller's budget profile (issue #110, PER-03..PER-06): " +
    'its id and three targets in basis points that sum 10000. A user who never chose a profile ' +
    'gets 50_30_20. Requires x-api-key + a valid session.',
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: "The caller's budget profile.",
      content: {
        'application/json': { schema: perfilPresupuestoResponseSchema },
      },
    },
  },
};

/**
 * `PUT /api/perfil/presupuesto` (#110, ADR-005 §7) — replaces the caller's
 * budget profile. The summaries read it on every request, so the change
 * applies to every month, past ones too (PER-06).
 */
const perfilPresupuestoPutOperation: ZodOpenApiOperationObject = {
  summary: "Replace the current user's budget profile",
  description:
    "Authenticated endpoint that replaces the caller's budget profile (issue #110, PER-03..PER-06). " +
    'Send a predefined id (50_30_20, 65_20_15, 80_10_10, shown as «Salir de deudas», or 90_5_5), ' +
    'or `personalizado` with three non-negative targets in basis points. Custom targets that do not ' +
    'sum 10000 return 400 PERFIL_NO_SUMA_100 and a negative target returns 400 META_INVALIDA; in ' +
    'both cases the stored profile does not change. `GET /api/resumen`, `GET /api/resumen/anual`, ' +
    '`GET /api/resumen/semaforo` and `GET /api/buckets/{bucket}/detalle` measure every month against ' +
    'the current profile. Requires x-api-key + a valid session.',
  requestBody: {
    content: {
      'application/json': {
        schema: perfilPresupuestoUpdateRequestOpenApiSchema,
      },
    },
  },
  responses: {
    '403': {
      description:
        'The account is on the free plan and this function is Plus (PLA-01). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written.',
      content: {
        'application/json': { schema: planPlusRequeridoErrorResponseSchema },
      },
    },
    '401': respuesta401Protegida,
    '200': {
      description: 'Profile saved; the stored profile is returned.',
      content: {
        'application/json': { schema: perfilPresupuestoResponseSchema },
      },
    },
    '400': {
      description:
        'Malformed body (BODY_INVALIDO), custom targets that do not sum 10000 (PERFIL_NO_SUMA_100), or a negative target (META_INVALIDA).',
      content: { 'application/json': { schema: perfilErrorResponseSchema } },
    },
  },
};

/**
 * `PATCH /api/perfil/password` (US-040, design.md §5.5) — changes the
 * caller's own password. Revokes every OTHER active session belonging to
 * the caller's user (PERF040-06) — the caller's own session stays valid.
 * `204` on success: no displayable state changes, so there is no body to
 * return (Q2's asymmetry with `PATCH /api/perfil`).
 */
const perfilPasswordUpdateOperation: ZodOpenApiOperationObject = {
  summary: "Change the current user's password",
  description:
    "Authenticated endpoint that changes the caller's own password (US-040, " +
    'PERF040-03/05/06). `passwordActual` is REQUIRED. On success, EVERY OTHER active ' +
    "session belonging to the caller's user is revoked — the session that made this " +
    'request stays valid. A wrong `passwordActual` returns the SAME generic 403 ' +
    'PERFIL_RECHAZADO used by `PATCH /api/perfil` (anti-enumeration) — 403, never 401: ' +
    '401 is reserved for an invalid session. `passwordNueva` must satisfy the domain ' +
    'password rules (8-128 characters) — an invalid one is rejected with 400 ' +
    'PASSWORD_INVALIDA before any write. Requires x-api-key + a valid session.',
  requestBody: {
    content: { 'application/json': { schema: passwordUpdateRequestSchema } },
  },
  responses: {
    '401': respuesta401Protegida,
    '204': {
      description:
        'Password changed. No response body — every other session was revoked.',
    },
    '400': {
      description: 'Malformed body, or an invalid passwordNueva.',
      content: { 'application/json': { schema: perfilErrorResponseSchema } },
    },
    '403': {
      description: 'An incorrect current password.',
      content: { 'application/json': { schema: perfilErrorResponseSchema } },
    },
  },
};

/**
 * `POST /api/perfil/google/vincular` (US-041, VINC041-01, design.md §5.5) —
 * starts the explicit Google link round trip. Reuses `perfilErrorResponseSchema`
 * for every non-2xx body (same `/api/perfil` family, third occurrence —
 * `perfil-google.schema.ts` records the rule-of-three decision).
 */
const perfilGoogleVincularOperation: ZodOpenApiOperationObject = {
  summary: 'Start linking a Google identity to the current account',
  description:
    'Authenticated endpoint (US-041, VINC041-01/02) that re-verifies the current password and starts ' +
    "the OIDC round trip that will bind a Google identity to the CALLER's own account — no email " +
    'matching is involved. Responds with the authorization URL and sets the short-lived `md_oauth` ' +
    'cookie carrying an HMAC-signed link intent; the client performs a top-level navigation to that ' +
    'URL. Completion happens at GET /api/auth/google/callback, which redirects to ' +
    '`/configuracion?google=vinculado` or `/configuracion?google=error` and issues NO new session. ' +
    'Rejected for a wrong current password (403 ' +
    'PERFIL_RECHAZADO), and when the account already carries a Google identity (409 ' +
    'GOOGLE_YA_VINCULADO — unlink first). 404 when Google login is not active (AUTH-16).',
  requestBody: {
    content: { 'application/json': { schema: vincularGoogleRequestSchema } },
  },
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description:
        'The Google OAuth authorization URL to navigate to. Sets Set-Cookie: md_oauth (state, nonce, codeVerifier, signed link).',
      content: {
        'application/json': { schema: vincularGoogleResponseSchema },
      },
    },
    '400': {
      description: 'Malformed body.',
      content: { 'application/json': { schema: perfilErrorResponseSchema } },
    },
    '403': {
      description: 'An incorrect current password.',
      content: { 'application/json': { schema: perfilErrorResponseSchema } },
    },
    '409': {
      description: 'The account already has a linked Google identity.',
      content: { 'application/json': { schema: perfilErrorResponseSchema } },
    },
    '503': {
      description: 'Google authorization is temporarily unreachable.',
      content: { 'application/json': { schema: perfilErrorResponseSchema } },
    },
    '404': {
      description:
        'Google login is not active — GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET are not both configured (AUTH-16).',
    },
  },
};

/**
 * `POST /api/perfil/google/desvincular` (US-041, VINC041-05, design.md
 * §5.5). No activation gate — unlike vincular, this endpoint stays mounted
 * even when Google login is off, so no 404 branch exists here.
 */
const perfilGoogleDesvincularOperation: ZodOpenApiOperationObject = {
  summary: 'Unlink the Google identity from the current account',
  description:
    'Authenticated endpoint (US-041, VINC041-05) that re-verifies the current password and clears ' +
    "the CALLER's own googleSub. Idempotent: a second call after success still responds 204. " +
    'Rejected for a wrong current password (403 ' +
    'PERFIL_RECHAZADO), and when the account has no passwordHash (403 VINCULO_REQUIERE_PASSWORD — ' +
    'CA-03: an account may never be left without an access method). Mounted unconditionally, ' +
    'independent of whether Google login is currently active.',
  requestBody: {
    content: {
      'application/json': { schema: desvincularGoogleRequestSchema },
    },
  },
  responses: {
    '401': respuesta401Protegida,
    '204': { description: 'The Google identity is no longer linked.' },
    '400': {
      description: 'Malformed body.',
      content: { 'application/json': { schema: perfilErrorResponseSchema } },
    },
    '403': {
      description:
        'An incorrect current password, or the account has no passwordHash to fall back on.',
      content: { 'application/json': { schema: perfilErrorResponseSchema } },
    },
  },
};

/**
 * `DELETE /api/cuenta` — in-app account deletion (Apple 5.1.1(v), Google
 * Play, Ley 21.719). The account is always the session's; the body only
 * carries the explicit confirmation.
 */
const cuentaDeleteOperation: ZodOpenApiOperationObject = {
  summary: 'Delete the current account and all its data',
  description:
    "Authenticated endpoint that permanently deletes the CALLER's account in one transaction: " +
    'every session (all devices), transaction, ingestion, classification pattern, category, bank ' +
    'account and the user itself. Requires x-api-key + a valid session and the explicit body ' +
    'confirmation "ELIMINAR" (a valid session alone is not enough). Irreversible. External ' +
    'identity tokens are revoked best-effort first; a revocation failure never blocks the ' +
    'deletion. The session cookie is cleared on success; a repeated call with the now-deleted ' +
    'session answers 401.',
  requestBody: {
    content: { 'application/json': { schema: cuentaDeleteRequestSchema } },
  },
  responses: {
    '401': respuesta401Protegida,
    '204': { description: 'Account and data deleted. No response body.' },
    '400': {
      description:
        'Missing or wrong confirmation (code CONFIRMACION_INVALIDA). Nothing was deleted.',
      content: { 'application/json': { schema: cuentaErrorResponseSchema } },
    },
  },
};

/** AUTH-06, ADR-006 §7: sign out on every device. */
const sesionesDeleteOperation: ZodOpenApiOperationObject = {
  summary: 'Sign out on every device',
  description:
    "Authenticated endpoint that revokes every session of the CALLER's account, the calling one " +
    'included: every device, this one too, has to sign in again. No request body. The session ' +
    'cookie is cleared on success; a repeated call with the now-revoked session answers 401. ' +
    'An anonymous account (no Apple, Google or password, ADR-013) is refused with 409 ' +
    'CUENTA_ANONIMA and nothing is revoked: it could not sign in again and would lose its data.',
  responses: {
    '401': respuesta401Protegida,
    '204': { description: 'Every session revoked. No response body.' },
    '409': {
      description:
        'Anonymous account (code CUENTA_ANONIMA). Nothing was revoked; link the account first.',
      content: { 'application/json': { schema: sesionesErrorResponseSchema } },
    },
  },
};

/** Anonymous account (ADR-013): sign-up without Apple, Google or email. */
const authAnonimoOperation: ZodOpenApiOperationObject = {
  summary: 'Create an anonymous account',
  description:
    'Public endpoint (requires x-api-key only, session-public — no prior session needed) that creates ' +
    'an account with no Apple or Google identity, no email and no password, with its own copy of the ' +
    'classification catalog, and answers a session exactly like the sign-in endpoints. The app calls it ' +
    'once, when the person accepts the terms and chooses to continue without an account, and stores the ' +
    'token: an anonymous account cannot sign in again, so losing the token loses the data. Its session ' +
    'lasts 365 days and every use extends it (at most one write per day). `versionTerminos` and ' +
    '`versionPrivacidad` follow the sign-up rule of the token endpoints: stored with the account in the ' +
    'same transaction; both or neither; required when CONSENTS_REQUIRED is on. Every request counts ' +
    "against this endpoint's own IP budget and a successful sign-up never releases it. The account can " +
    'later be linked with POST /api/cuenta/vincular/apple or /google. No Set-Cookie.',
  requestBody: {
    content: { 'application/json': { schema: authAnonimoRequestSchema } },
  },
  responses: {
    '401': respuesta401SoloApiKey,
    '200': {
      description: 'Account created — identical shape to POST /api/auth/login.',
      content: {
        'application/json': { schema: authLoginResponseSchema },
      },
    },
    '400': {
      description:
        'The accepted versions are missing while required, incomplete or malformed (TERMINOS_NO_ACEPTADOS). Nothing was created.',
      content: {
        'application/json': { schema: terminosNoAceptadosResponseSchema },
      },
    },
    '429': {
      description: 'Rate-limited: too many sign-ups from this IP.',
    },
    '503': {
      description:
        'An internal dependency failed (SERVICIO_NO_DISPONIBLE). Retryable.',
      content: {
        'application/json': { schema: servicioNoDisponibleResponseSchema },
      },
    },
  },
};

const DESCRIPCION_VINCULAR =
  "Authenticated endpoint that turns the CALLER's anonymous account (ADR-013) into an ordinary one " +
  'by attaching a verified identity; no data is moved. The user is always the session user. On ' +
  'success the current session is revoked and a new ordinary session is returned: replace the stored ' +
  'token with it. If the identity already owns another account — by its `sub`, or by a verified email ' +
  'that is not an Apple private relay — the answer is 409 CUENTA_YA_EXISTE and nothing is written: ' +
  'the anonymous data stays untouched, and the app may offer to sign in to that account. A caller ' +
  'that already has a sign-in method gets 409 CUENTA_NO_ANONIMA. A token that does not verify is 400 ' +
  'IDENTIDAD_INVALIDA, deliberately not 401, because the session itself is still valid. ';

const respuestasVincular = {
  '401': respuesta401Protegida,
  '200': {
    description:
      'Linked. A new session — identical shape to POST /api/auth/login.',
    content: {
      'application/json': { schema: authLoginResponseSchema },
    },
  },
  '400': {
    description:
      'Malformed or incomplete body (BODY_INVALIDO), or a token that did not verify (IDENTIDAD_INVALIDA).',
    content: {
      'application/json': { schema: identidadInvalidaResponseSchema },
    },
  },
  '409': {
    description:
      'The identity already owns another account (CUENTA_YA_EXISTE) or the caller is not anonymous (CUENTA_NO_ANONIMA). Nothing was written.',
    content: {
      'application/json': { schema: vinculacionRechazadaResponseSchema },
    },
  },
  '429': {
    description: 'Rate-limited: too many attempts from this IP.',
  },
  '503': {
    description:
      'The identity could not be checked: the provider is unreachable or an internal dependency failed (SERVICIO_NO_DISPONIBLE). Retryable.',
    content: {
      'application/json': { schema: servicioNoDisponibleResponseSchema },
    },
  },
};

const cuentaVincularAppleOperation: ZodOpenApiOperationObject = {
  summary: 'Link the anonymous account to Sign in with Apple',
  description:
    DESCRIPCION_VINCULAR +
    'The body is the one of POST /api/auth/apple/token without the terms versions; the nonce is ' +
    'checked the same way, and `authorizationCode` is exchanged best-effort so the Apple token can be ' +
    'revoked when the account is deleted. 404 when APPLE_BUNDLE_ID is not configured.',
  requestBody: {
    content: {
      'application/json': { schema: cuentaVincularAppleRequestSchema },
    },
  },
  responses: {
    ...respuestasVincular,
    '404': {
      description:
        'Sign in with Apple is not active — APPLE_BUNDLE_ID is not configured.',
    },
  },
};

const cuentaVincularGoogleOperation: ZodOpenApiOperationObject = {
  summary: 'Link the anonymous account to Google',
  description:
    DESCRIPCION_VINCULAR +
    'The body carries the Google ID token of the native sign-in, verified like in ' +
    'POST /api/auth/google/token. 404 when no mobile Google client ID is configured.',
  requestBody: {
    content: {
      'application/json': { schema: cuentaVincularGoogleRequestSchema },
    },
  },
  responses: {
    ...respuestasVincular,
    '404': {
      description:
        'Google sign-in for the native apps is not active — no mobile client ID is configured.',
    },
  },
};

const cuentaFusionarOperation: ZodOpenApiOperationObject = {
  summary: 'Merge an anonymous account into the caller account',
  description:
    "Authenticated endpoint that merges the data of an ANONYMOUS account (ADR-013) into the CALLER's " +
    'account (ADR-014). The destination is always the session user; the origin is the account that owns ' +
    '`tokenOrigen`, its session token, which proves the caller owns it. Everything happens in one ' +
    'database transaction: all or nothing. Bank accounts with the same bank, type and account number ' +
    'are united (the others are moved); movements of a united account that the caller already has are ' +
    'dropped with the ingest duplicate rule and counted in `duplicadosOmitidos`, the rest move keeping ' +
    'their category and bucket; categories with the same bucket and name are replaced by the caller ' +
    'ones, the others move with their patterns; patterns whose text the caller already has are dropped. ' +
    'The caller keeps its own name, email, budget profile, goals, cut day, declared income and consents; ' +
    "a caller without a declared income takes the origin's (#338). " +
    'The origin sessions and the origin user are deleted: the merge is irreversible, and a second call ' +
    'with the same token answers 409 ORIGEN_INVALIDO. A bad origin token is deliberately never a 401, ' +
    'because the session itself is still valid. Additive endpoint: no existing contract changes.',
  requestBody: {
    content: { 'application/json': { schema: cuentaFusionarRequestSchema } },
  },
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: 'Merged. The counts of what moved and what was dropped.',
      content: {
        'application/json': { schema: cuentaFusionarResponseSchema },
      },
    },
    '400': {
      description:
        'Missing or malformed body (BODY_INVALIDO). Nothing was written.',
      content: {
        'application/json': { schema: bodyInvalidoResponseSchema },
      },
    },
    '409': {
      description:
        'The origin token is unknown or expired, its account is not anonymous or it is the caller own account (ORIGEN_INVALIDO); or the caller is itself anonymous (DESTINO_ANONIMO). Nothing was written.',
      content: {
        'application/json': { schema: fusionRechazadaResponseSchema },
      },
    },
    '429': {
      description: 'Rate-limited: too many attempts from this IP.',
    },
    '503': {
      description:
        'An internal dependency failed (SERVICIO_NO_DISPONIBLE). The transaction rolled back and nothing was written. Retryable.',
      content: {
        'application/json': { schema: servicioNoDisponibleResponseSchema },
      },
    },
  },
};

const semaforoDetalleOperation: ZodOpenApiOperationObject = {
  summary:
    'Semáforo detail: zone-band edges, diagnosis, and CLP-to-Verde advice',
  description:
    'Authenticated sibling detail endpoint to GET /api/resumen (US-049): exposes the semáforo ' +
    "classification's WHY and WHAT-TO-DO — per-bucket zone-band edges, a backend-generated " +
    'Spanish diagnosis naming the driving bucket(s), and a CLP amount+direction that would ' +
    'return each Amarillo/Rojo bucket to Verde. Requires x-api-key + a valid session ' +
    '(RNF-SEC-006, per-user isolation, ISO-01/ISO-02).',
  requestParams: {
    query: semaforoDetalleQuerySchema,
  },
  responses: {
    '403': respuesta403MesOculto,
    '401': respuesta401Protegida,
    '200': {
      description: 'Semáforo detail for the resolved period.',
      content: {
        'application/json': { schema: semaforoDetalleResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid periodo — either a transport-shape mismatch or a malformed YYYY-MM value (domain-level, PeriodoMes VO).',
    },
  },
};

const bucketDetalleMesOperation: ZodOpenApiOperationObject = {
  summary: 'Bucket detail grouped by category for a month',
  description:
    'Authenticated sibling detail endpoint to GET /api/buckets/{bucket} (US-051): returns the ' +
    'month×bucket detail GROUPED by category — a header with totals and % vs meta, and category ' +
    'groups carrying ALL their transactions (BigInt-safe strings, no account PII per MBD-08). ' +
    'Accepts only the three spend buckets (Necesidades, Deseos, Ahorro); Ingreso ' +
    'is out of scope (US-052) and rejected with a scrubbed 400. Requires x-api-key + a valid ' +
    'session (RNF-SEC-006, per-user isolation, ISO-01/ISO-02).' +
    ' Ordering: `grupos` by `subtotal` descending, ties by category name (es-CL), with the synthetic "Sin categoría" group always last; within a group, `transacciones` by amount (`monto`) descending, then `fecha` ascending, then `id` ascending.',
  requestParams: {
    path: bucketsPathParamsSchema,
    query: bucketDetalleMesQuerySchema,
  },
  responses: {
    '403': respuesta403MesOculto,
    '401': respuesta401Protegida,
    '200': {
      description:
        'Month×bucket detail grouped by category for the resolved period (MBD-01/02/03/05/08).',
      content: {
        'application/json': { schema: bucketDetalleMesResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid bucket (outside the 4-bucket allowlist, e.g. Ingresos) or invalid periodo — both domain-level (BucketInvalidoError / PeriodoInvalidoError), scrubbed messages.',
    },
  },
};

const ingresosMesOperation: ZodOpenApiOperationObject = {
  summary: 'Monthly income list by origin (bank/Manual)',
  description:
    'Authenticated sibling endpoint to GET /api/buckets/{bucket}/detalle (US-052): returns the ' +
    'monthly income detail — a header with the total Σ abono (BigInt-safe string) and count, and ' +
    'ALL transactions with their origin = bank NAME verbatim (CA-02, MID-02) or "Manual", never ' +
    'account PII (tipoCuenta/numeroCuenta, MID-06). Top-level path, NOT a buckets sub-resource: ' +
    'GET /api/buckets/Ingresos/detalle keeps rejecting Ingresos with its own scrubbed 400 (MBD-07, ' +
    'US-051). Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation, ISO-01/ISO-02).' +
    ' Ordering: `transacciones` by `fecha` ascending, ties by `id` ascending.',
  requestParams: {
    query: ingresosMesQuerySchema,
  },
  responses: {
    '403': respuesta403MesOculto,
    '401': respuesta401Protegida,
    '200': {
      description:
        'Monthly income list for the resolved period — exactly {total, conteo, transacciones} ' +
        'with origen = bank name verbatim or "Manual" (MID-01/02/03/05).',
      content: {
        'application/json': { schema: ingresosMesResponseSchema },
      },
    },
    '400': {
      description:
        'Invalid periodo — malformed YYYY-MM value (domain-level, PeriodoMes VO → ' +
        'PeriodoInvalidoError, MID-04); the scrubbed message never echoes the raw input.',
    },
  },
};

/**
 * `GET /api/plan` (ADR-012 §2, ADR-015 §2) — the plan of the session user.
 */
const planOperation: ZodOpenApiOperationObject = {
  summary: 'Plan of the session user (free or Plus)',
  description:
    'The API decides whether the account has Plus (ADR-006): it does when it has a store subscription ' +
    'in force or a grant in force (the 30-day trial, the lifetime grant of a tester or the Fundador ' +
    'purchase). The apps show this answer and never authorise from what the store SDK reports. ' +
    'A subscription or grant that ends leaves the account on the free plan with all its data (PLA-07). ' +
    'Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).',
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: "The caller's plan.",
      content: {
        'application/json': { schema: planResponseSchema },
      },
    },
  },
};

const periodosOperation: ZodOpenApiOperationObject = {
  summary: 'Months that have movements for the session user',
  description:
    'Feeds the month selector of Resumen, Detalle de bucket and Ingresos del mes. Lists every ' +
    'month (YYYY-MM, UTC) in which the session user has at least one movement: any transaction ' +
    'counts, expense or income-only, whatever its category (internal categories included) — the ' +
    'same rule as the default period of GET /api/resumen, with the same UTC month derivation, so a ' +
    'listed month always has data there. Requires x-api-key + a valid session (RNF-SEC-006, ' +
    'per-user isolation). Ordering: `periodos` most recent first, no duplicates; empty list when ' +
    'the user has no movements.',
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: 'Months with data, most recent first.',
      content: {
        'application/json': { schema: periodosResponseSchema },
      },
    },
  },
};

/**
 * OpenAPI request schema for `POST /api/movimientos` (US-058, D-12, T-20).
 *
 * Uses z.union (not z.discriminatedUnion) because zod-openapi v5 cannot iterate
 * the branches of z.discriminatedUnion for oneOf emission without crashing.
 * Runtime validation uses registrarMovimientoManualSchema (z.discriminatedUnion
 * with .strict()) in the route.
 *
 * zod-openapi v5 emits anyOf for z.union — there is no cheap oneOf override at
 * the union level. Clients should treat the two anyOf branches as mutually
 * exclusive (discriminated by `tipo`).
 *
 * The Ingreso variant uses .strict() so additionalProperties:false is emitted,
 * matching the runtime discriminatedUnion+strict rejection of stray fields.
 */
const registrarMovimientoManualRequestOpenApiSchema = z.union([
  z
    .object({
      tipo: z.literal('Ingreso'),
      fecha: z
        .string()
        .describe(
          'Date of the movement, YYYY-MM-DD. Domain enforces ≤ today (future ⇒ 400).',
        ),
      descripcion: z.string(),
      monto: z
        .string()
        .describe(
          'BigInt-safe decimal string (never a JSON number). ' +
            'Domain enforces: positive integer, no float, overflow guard (> Number.MAX_SAFE_INTEGER ⇒ 400).',
        ),
    })
    .strict()
    .describe(
      'Ingreso variant — strict (stray bucket/categoriaId ⇒ 400, Q3 resolution). ' +
        'Auto-classified to {bucket=Ingreso, categoriaId=null} by construction (D-10).',
    ),
  z
    .object({
      tipo: z.literal('Gasto'),
      fecha: z.string().describe('Date of the movement, YYYY-MM-DD.'),
      descripcion: z.string(),
      monto: z.string().describe('BigInt-safe decimal string.'),
      bucket: z
        .enum(['Necesidades', 'Deseos', 'Ahorro'])
        .describe(
          'Required for Gasto. One of Necesidades | Deseos | Ahorro. ' +
            'Ingreso is invalid here (D-12).',
        ),
      categoriaId: z
        .string()
        .min(1)
        .describe(
          'Required for Gasto. Must be a non-empty string belonging to the calling user catalog ' +
            'AND map to the supplied bucket ' +
            '(CategoriaFueraDeCatalogoError / BucketCategoriaNoConcuerdaError => 400).',
        ),
    })
    .describe(
      'Gasto variant — requires bucket ∈ {Necesidades, Deseos, Ahorro} and categoriaId.',
    ),
]);

/**
 * Response schema for `POST /api/movimientos` 201 (US-058, D-12, T-20).
 *
 * Mirrors `RegistrarMovimientoManualResponseDto` — amounts as BigInt-safe strings,
 * `origen` is the literal "Manual". `aRegistrarMovimientoManualResponseDto` is
 * the sync guarantee this schema is checked against.
 */
const registrarMovimientoManualResponseSchema = z
  .object({
    id: z.string(),
    fecha: z.string().describe('ISO-8601 UTC timestamp.'),
    descripcion: z.string(),
    cargo: z
      .string()
      .describe('BigInt-safe decimal string; "0" for Ingreso rows.'),
    abono: z
      .string()
      .describe('BigInt-safe decimal string; "0" for Gasto rows.'),
    bucket: z
      .string()
      .describe(
        'Bucket enum value (Ingreso | Necesidades | Deseos | Ahorro). ' +
          'Ingreso rows always carry "Ingreso"; Gasto rows carry the caller-supplied bucket.',
      ),
    categoriaId: z
      .string()
      .nullable()
      .describe(
        'null for Ingreso rows; the caller-supplied categoriaId for Gasto rows.',
      ),
    origen: z
      .literal('Manual')
      .describe(
        'Provenance marker — always "Manual" for this endpoint (C-a, D-13).',
      ),
  })
  .meta({
    id: 'RegistrarMovimientoManualResponse',
    description:
      'POST /api/movimientos 201 — the persisted manual movement (US-058, D-12). ' +
      'Amounts are BigInt-safe strings. `origen` is always "Manual".',
  });

/**
 * `POST /api/movimientos` (US-058, D-12, T-20) — register a single hand-typed
 * movement. Type-first: Ingreso is auto-classified; Gasto requires bucket +
 * categoriaId from the caller's own catalog.
 *
 * Strict discriminated union on `tipo`: an Ingreso body carrying stray
 * `bucket`/`categoriaId` fields is rejected 400 (Q3 resolution, design §2).
 * Amounts travel as BigInt-safe strings (never JSON numbers).
 * Business rules (fecha ≤ today, monto overflow, catalog membership) are
 * domain-layer concerns — not transport shape (layer-honesty gate, D-12).
 */
/**
 * 400 body of `POST /api/movimientos` (#157, MOV-02): one stable `code` per
 * cause so the apps can mark the field that failed. `code` is an open string,
 * like `CatalogoErrorResponse`, so a new cause is additive for clients.
 */
const movimientoManualErrorResponseSchema = z
  .object({
    message: z.string(),
    code: z.string().meta({
      description:
        'BODY_INVALIDO (shape: stray or missing fields, monto as a JSON number, fecha not YYYY-MM-DD); ' +
        'FECHA_FUTURA; DESCRIPCION_VACIA; DESCRIPCION_LARGA; MONTO_INVALIDO; MONTO_OVERFLOW; SIN_MONTOS; ' +
        'MONTO_NEGATIVO; CARGO_Y_ABONO (unreachable, kept for exhaustiveness); ' +
        "CATEGORIA_FUERA_DE_CATALOGO (categoriaId is not in the caller's catalog); " +
        'BUCKET_CATEGORIA_NO_CONCUERDA (the category belongs to another bucket).',
    }),
  })
  .meta({
    id: 'MovimientoManualErrorResponse',
    description:
      'Error body of POST /api/movimientos 400. `message` is a fixed text with no amounts or ids (ADR-013).',
  });

const registrarMovimientoManualOperation: ZodOpenApiOperationObject = {
  summary: 'Register a manual movement (type-first: Ingreso or Gasto)',
  description:
    'Authenticated endpoint that registers a single hand-typed movement with no cartola ' +
    '(US-058, D-12). Type-first: `tipo=Ingreso` auto-classifies to {bucket=Ingreso, ' +
    'categoriaId=null}; `tipo=Gasto` requires `bucket` ∈ {Necesidades, Deseos, Ahorro} ' +
    "and a `categoriaId` from the caller's own catalog. " +
    'The Ingreso variant is strict (stray `bucket`/`categoriaId` ⇒ 400, Q3 resolution). ' +
    '`monto` is a BigInt-safe decimal string (JSON number ⇒ 400). ' +
    '`fecha` must be YYYY-MM-DD; domain enforces ≤ today (future ⇒ 400). ' +
    "A per-user sentinel Account (banco='Manual') is created lazily (MAN-04). " +
    "The persisted row has `ingestaId=null`, `origen='Manual'`, and is immune to " +
    '`DELETE /api/ingestas/:id` (SQL NULL-equality, CA-04). ' +
    'Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation, ISO-01/ISO-02).',
  requestBody: {
    content: {
      'application/json': {
        schema: registrarMovimientoManualRequestOpenApiSchema,
      },
    },
  },
  responses: {
    '403': respuesta403MesOculto,
    '401': respuesta401Protegida,
    '201': {
      description:
        'Movement registered. Response carries id, fecha (ISO), descripcion (plaintext), ' +
        'cargo/abono (BigInt-safe strings), bucket, categoriaId, and origen="Manual" (D-08/D-12). ' +
        'No DB read-back — values sourced from the in-memory VO.',
      content: {
        'application/json': { schema: registrarMovimientoManualResponseSchema },
      },
    },
    '400': {
      description:
        'Shape mismatch (Zod: stray fields on Ingreso, missing bucket/categoriaId on Gasto, ' +
        'monto as JSON number, wrong fecha format) OR domain validation failure ' +
        '(MovimientoManualInvalidoError: FECHA_FUTURA, DESCRIPCION_VACIA/LARGA, MONTO_INVALIDO/OVERFLOW, ' +
        'SIN_MONTOS, MONTO_NEGATIVO) OR catalog cascade failure (CategoriaFueraDeCatalogoError, ' +
        'BucketCategoriaNoConcuerdaError). Amounts are scrubbed from every error message (ADR-013). ' +
        'Every 400 carries a stable `code` naming the cause (#157).',
      content: {
        'application/json': { schema: movimientoManualErrorResponseSchema },
      },
    },
    '500': {
      description:
        'Infrastructure fault — sentinel upsert, catalog load, or Transaccion.create failed ' +
        '(PersistenciaFallidaError). Retryable.',
    },
  },
};

/**
 * `DELETE /api/movimientos/:id` (correccion-movimientos-manuales, ADR-040,
 * D-01b) — delete a manual movement owned by the authenticated user.
 *
 * Merged 404 (DEL-02, anti-enumeration): absent id, another user's row, and
 * an owned-but-not-manual row all produce the IDENTICAL response — never a
 * distinct "not manual" error, which would leak provenance.
 */
const eliminarMovimientoManualOperation: ZodOpenApiOperationObject = {
  summary: 'Delete a manual movement',
  description:
    'Authenticated endpoint that deletes a Transaccion owned by the calling user with ' +
    "origen='Manual' (correccion-movimientos-manuales, ADR-040). Ingesta-born rows are " +
    'never individually deletable — delete the whole ingesta instead (DELETE ' +
    '/api/ingestas/:id). Requires x-api-key + a valid session (RNF-SEC-006, per-user ' +
    'isolation).',
  requestParams: {
    path: movimientoDeletePathParamsSchema,
  },
  responses: {
    '401': respuesta401Protegida,
    '204': {
      description: 'Movement deleted. No response body.',
    },
    '404': {
      description:
        'Anti-enumeration: the transaction does not exist, does not belong to the ' +
        "authenticated user, or is not origen='Manual' (ingesta-born rows collapse " +
        'into this same response).',
    },
  },
};

/**
 * `GET /api/consentimientos` (#112, ADR-005 §7) — the caller's consents.
 */
const consentimientosGetOperation: ZodOpenApiOperationObject = {
  summary: "List the current user's consents",
  description:
    "Authenticated endpoint that returns the caller's consents (issue #112, AUTH-03, PRI-02, PRI-06): " +
    'terms, privacy and statement processing, each with its version and dates. A row with ' +
    '`revocadoEn` null is in force. Requires x-api-key + a valid session.',
  responses: {
    '401': respuesta401Protegida,
    '200': {
      description: "The caller's consents.",
      content: {
        'application/json': { schema: consentimientosResponseSchema },
      },
    },
  },
};

/**
 * `POST /api/consentimientos` (#112, ADR-005 §7) — records an acceptance.
 */
const consentimientosPostOperation: ZodOpenApiOperationObject = {
  summary: 'Accept a consent',
  description:
    'Authenticated endpoint that records an acceptance (issue #112, PRI-02). Accepting the version ' +
    'already in force changes nothing and returns that row; another version revokes it and adds a ' +
    'new one, so the history is kept. Requires x-api-key + a valid session.',
  requestBody: {
    content: { 'application/json': { schema: consentimientoRequestSchema } },
  },
  responses: {
    '401': respuesta401Protegida,
    '201': {
      description: 'The consent in force.',
      content: {
        'application/json': { schema: consentimientoResponseSchema },
      },
    },
    '400': {
      description:
        'Malformed body (BODY_INVALIDO) or a version with an invalid format (VERSION_CONSENTIMIENTO_INVALIDA).',
      content: { 'application/json': { schema: perfilErrorResponseSchema } },
    },
  },
};

/**
 * `POST /api/eventos` (ADR-011 §2, SOP-03) — stores a batch of product events.
 */
const eventosPostOperation: ZodOpenApiOperationObject = {
  summary: 'Record product events',
  description:
    'Authenticated endpoint that stores a batch of product events (ADR-011 §2). The names come from a ' +
    'closed list and each event is validated against its own schema: properties only take values from ' +
    'closed lists, never amounts, descriptions, emails or free text. The platform and version come from ' +
    'the x-app-platform and x-app-version headers. The batch is stored whole or not at all. Requires ' +
    'x-api-key + a valid session.',
  requestBody: {
    content: { 'application/json': { schema: eventosRequestSchema } },
  },
  responses: {
    '401': respuesta401Protegida,
    '204': { description: 'The batch was stored.' },
    '400': {
      description:
        'Malformed body, an unknown event, a property outside its closed list or more than 50 events (BODY_INVALIDO).',
      content: { 'application/json': { schema: perfilErrorResponseSchema } },
    },
  },
};

/**
 * `DELETE /api/consentimientos/{tipo}` (#112, PRI-06) — revokes a consent.
 */
const consentimientosDeleteOperation: ZodOpenApiOperationObject = {
  summary: 'Revoke a consent',
  description:
    'Authenticated endpoint that revokes the consent in force of a type (issue #112, PRI-06); the ' +
    'row stays as history. Revoking `cartolas` blocks new imports when CONSENTS_REQUIRED is on. ' +
    'Idempotent: with nothing in force it still returns 204. Requires x-api-key + a valid session.',
  requestParams: { path: consentimientoParamsSchema },
  responses: {
    '401': respuesta401Protegida,
    '204': { description: 'Revoked. No body.' },
    '400': {
      description: 'Unknown type (TIPO_CONSENTIMIENTO_INVALIDO).',
      content: { 'application/json': { schema: perfilErrorResponseSchema } },
    },
  },
};

/**
 * `GET /api/config` (ADR-005 §4.5, #116) — session-public, api-key required.
 * The optional `X-App-*` headers only feed `actualizacionRequerida`; an
 * invalid or missing value yields `null`, never a 400.
 */
const configOperation: ZodOpenApiOperationObject = {
  summary: 'Remote app configuration (minimum version, free plan, flags)',
  description:
    'Public endpoint (requires x-api-key only, session-public — no prior session needed). Returns the ' +
    'minimum supported app version per platform, the free plan limits and the feature flags, all taken ' +
    'from the API configuration so they change without shipping a new app. When X-App-Platform and ' +
    'X-App-Version are valid, actualizacionRequerida says whether the installed version is below the ' +
    'minimum (the app then asks the user to update); otherwise it is null.',
  requestParams: {
    header: configHeadersSchema,
  },
  responses: {
    '401': respuesta401SoloApiKey,
    '200': {
      description: 'Current remote configuration.',
      content: {
        'application/json': { schema: configResponseSchema },
      },
    },
  },
};

/**
 * Explicit, FIXED-ORDER registration — one entry per endpoint. This order is
 * part of the determinism contract (openapi-contract-express design):
 * appending future endpoints (Slice 1+) must append here, never reorder
 * entries already registered, so `openapi:check` only ever diffs genuine
 * contract changes.
 */
const paths: ZodOpenApiPathsObject = {
  '/version': { get: versionOperation },
  '/api/resumen': { get: resumenOperation },
  '/api/resumen/anual': { get: resumenAnualOperation },
  '/api/resumen/lectura': { get: lecturaMesOperation },
  '/api/movimientos': {
    get: movimientosOperation,
    post: registrarMovimientoManualOperation,
  },
  '/api/movimientos/exportar': { get: exportarMovimientosOperation },
  '/api/movimientos/{id}': { delete: eliminarMovimientoManualOperation },
  '/api/buckets/{bucket}': { get: bucketsOperation },
  '/api/ingestas': { get: ingestasOperation },
  '/api/auth/me': { get: authMeOperation },
  '/api/ingestas/preview': { post: ingestaPreviewOperation },
  '/api/ingestas/{id}': {
    get: ingestaDetalleOperation,
    delete: ingestaDeleteOperation,
  },
  '/api/auth/login': { post: authLoginOperation },
  '/api/auth/logout': { post: authLogoutOperation },
  '/api/transacciones/{id}/categoria': {
    patch: transaccionesCategoriaOperation,
  },
  '/api/transacciones/{id}/ignorado': {
    patch: transaccionesIgnoradoOperation,
  },
  '/api/traspasos/sugeridos': { get: traspasosSugeridosOperation },
  '/api/traspasos': { post: traspasosCrearOperation },
  '/api/traspasos/{id}': { delete: traspasosDeshacerOperation },
  '/api/traspasos/descartados': { post: traspasosDescartarOperation },
  '/api/transacciones/{id}/parecidos': {
    get: transaccionesParecidosOperation,
  },
  '/api/auth/capabilities': { get: authCapabilitiesOperation },
  '/api/auth/google': { get: authGoogleInitiateOperation },
  '/api/auth/google/callback': { get: authGoogleCallbackOperation },
  '/api/auth/google/token': { post: authGoogleTokenOperation },
  '/api/auth/apple/token': { post: authAppleTokenOperation },
  '/api/auth/anonimo': { post: authAnonimoOperation },
  '/api/categorias': {
    get: categoriasListOperation,
    post: categoriasCreateOperation,
  },
  '/api/categorias/{id}': {
    patch: categoriasUpdateOperation,
    delete: categoriasDeleteOperation,
  },
  '/api/patrones': { post: patronesCreateOperation },
  '/api/patrones/vista-previa': { post: patronesVistaPreviaOperation },
  '/api/patrones/{id}': {
    patch: patronesUpdateOperation,
    delete: patronesDeleteOperation,
  },
  '/api/perfil': { patch: perfilUpdateOperation },
  '/api/perfil/password': { patch: perfilPasswordUpdateOperation },
  '/api/perfil/presupuesto': {
    get: perfilPresupuestoGetOperation,
    put: perfilPresupuestoPutOperation,
  },
  '/api/perfil/google/vincular': { post: perfilGoogleVincularOperation },
  '/api/perfil/google/desvincular': {
    post: perfilGoogleDesvincularOperation,
  },
  '/api/cuenta': { delete: cuentaDeleteOperation },
  '/api/sesiones': { delete: sesionesDeleteOperation },
  '/api/cuenta/vincular/apple': { post: cuentaVincularAppleOperation },
  '/api/cuenta/vincular/google': { post: cuentaVincularGoogleOperation },
  '/api/cuenta/fusionar': { post: cuentaFusionarOperation },
  '/api/resumen/semaforo': { get: semaforoDetalleOperation },
  '/api/buckets/{bucket}/detalle': { get: bucketDetalleMesOperation },
  '/api/ingresos/mes': { get: ingresosMesOperation },
  '/api/periodos': { get: periodosOperation },
  '/api/plan': { get: planOperation },
  '/api/ingestas/commit': { post: ingestaCommitOperation },
  '/api/transacciones/reevaluar': { post: reevaluarCategoriasOperation },
  '/api/config': { get: configOperation },
  '/api/consentimientos': {
    get: consentimientosGetOperation,
    post: consentimientosPostOperation,
  },
  '/api/consentimientos/{tipo}': { delete: consentimientosDeleteOperation },
  '/api/eventos': { post: eventosPostOperation },
};

/**
 * OpenAPI 3.0.3 says `nullable: true` does NOT extend an `enum`: a nullable
 * enum must also list `null` among its values, or strict validators reject
 * the `null` the API really returns. zod-openapi emits the enum without it,
 * so we append `null` to every `nullable` + `enum` schema.
 */
export function listNullInNullableEnums<T>(node: T): T {
  if (Array.isArray(node)) {
    node.forEach(listNullInNullableEnums);
  } else if (node !== null && typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    if (
      obj.nullable === true &&
      Array.isArray(obj.enum) &&
      !obj.enum.includes(null)
    ) {
      obj.enum.push(null);
    }
    Object.values(obj).forEach(listNullInNullableEnums);
  }
  return node;
}

export function buildOpenApiDocument() {
  return listNullInNullableEnums(
    createDocument(
      {
        // 3.0.x on purpose: Apple's swift-openapi-generator (apps/ios) drops properties
        // written as 3.1 `anyOf: [T, {type: "null"}]`, while 3.0 renders them as
        // `nullable: true`, which it supports. See apps/ios/README.md.
        openapi: '3.0.3',
        info: {
          title: 'MoneyDiary API',
          version: pkg.version,
          description:
            'HTTP contract for the MoneyDiary Express API, sourced from Zod schemas (ADR-011 amend).',
        },
        paths,
      },
      {
        // zod-openapi closes every response object with `additionalProperties: false`,
        // and the Swift generator turns that into a guard that rejects any key the
        // installed build does not know. Responses stay open so a new field is additive
        // (ADR-005, #238); request bodies keep the closure only where `.strict()` asks for it.
        override: ({ jsonSchema, io }) => {
          if (io === 'output' && jsonSchema.additionalProperties === false) {
            delete jsonSchema.additionalProperties;
          }
        },
      },
    ),
  );
}
