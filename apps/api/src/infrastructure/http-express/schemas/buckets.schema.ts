import { z } from 'zod';

/**
 * Path param contract for `GET /api/buckets/:bucket` (openapi-contract-express
 * rollout, Phase 10).
 *
 * TRANSPORT SHAPE ONLY (layer-honesty gate): `bucket` is any non-empty
 * string. The valid-bucket enum check is a DOMAIN rule
 * (`ObtenerDetalleBucketUseCase` → `BucketInvalidoError`) and MUST NOT be
 * duplicated here — an unrecognized bucket name still reaches the use case
 * and gets the existing scrubbed 400.
 */
export const bucketsPathParamsSchema = z.object({
  bucket: z
    .string()
    .describe(
      'Bucket name (raw path param). Validated against the domain enum by the use case, not this schema.',
    ),
});

/**
 * Query contract for `GET /api/buckets/:bucket` — mirrors `resumen.schema.ts`
 * (transport shape only, YYYY-MM format stays a domain rule).
 */
export const bucketsQuerySchema = z.object({
  periodo: z
    .string()
    .optional()
    .describe(
      'Month period, format YYYY-MM (e.g. 2026-07). Absent defaults to the latest month with at least one transaction for this user, falling back to the current month when the user has none (issue #747). Format is validated by the domain, not this schema.',
    ),
});

const categoriaSchema = z
  .object({
    id: z.string(),
    nombre: z.string(),
  })
  .nullable()
  .describe(
    'Folded category, or null for Ingreso rows or a row with no categoria assigned (issue #778 tramo 5b: SinCategoria no longer exists as a bucket).',
  );

const bucketTransaccionSchema = z.object({
  id: z.string(),
  fecha: z.string().describe('ISO-8601 UTC timestamp.'),
  descripcion: z.string(),
  cargo: z
    .string()
    .describe('BigInt-safe decimal string amount (never a JSON number).'),
  abono: z
    .string()
    .describe('BigInt-safe decimal string amount (never a JSON number).'),
  banco: z.string(),
  tipoCuenta: z.string(),
  numeroCuenta: z.string(),
  categoria: categoriaSchema,
  ignorado: z
    .boolean()
    .describe(
      'MOV-04: an ignored movement is listed with this mark but counts in no total or percentage.',
    ),
  sobregiro: z
    .boolean()
    .describe(
      'Rule 15: an automatic credit from the overdraft line. It is debt, not income: listed with this mark but counts in no total or percentage.',
    ),
  traspaso: z
    .boolean()
    .describe(
      'Rule 4: one side of a confirmed own-account transfer. It is neither income nor expense: listed with this mark but counts in no total or percentage.',
    ),
});

/**
 * Response contract for `GET /api/buckets/:bucket` (mirrors `DetalleBucketDto`,
 * `infrastructure/http/dto/detalle-bucket.dto.ts`). The `aDetalleBucketDto()`
 * mapper is the sync guarantee this schema is checked against — see
 * `buckets.schema.spec.ts`.
 */
export const bucketsResponseSchema = z
  .object({
    periodo: z.string().describe('Resolved period, format YYYY-MM.'),
    bucket: z.string().describe('Validated bucket name (echo, not raw input).'),
    transacciones: z.array(bucketTransaccionSchema),
  })
  .meta({
    id: 'DetalleBucketResponse',
    description: 'GET /api/buckets/:bucket — bucket drill-down (US-017).',
  });
