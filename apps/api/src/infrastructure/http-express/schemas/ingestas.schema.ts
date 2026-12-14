import { z } from 'zod';
import { movimientoItemSchema } from './movimientos.schema';

/**
 * `GET /api/ingestas` (openapi-contract-express rollout, Phase 10) has no
 * query or path params — a plain per-user list, so only a response schema is
 * needed.
 *
 * Mirrors `IngestaListItemDto`, `infrastructure/http/dto/ingesta-list.dto.ts`.
 * `estado` is a wire string-literal union (NOT the Prisma enum, ADR-005 —
 * the contract never leaks a persistence type across the boundary).
 * `totalTransacciones` is a ROW COUNT, plain `z.number().int()` — contrast
 * with the BigInt-safe-string treatment used for money fields elsewhere.
 */
const ingestaListItemSchema = z.object({
  id: z.string(),
  banco: z
    .string()
    .nullable()
    .describe('null when an early FALLIDA ingesta never resolved a bank.'),
  nombreArchivo: z.string(),
  estado: z.enum(['PROCESADA', 'FALLIDA']),
  motivoFallo: z.string().nullable(),
  fecha: z.string().describe('ISO-8601 UTC timestamp.'),
  totalTransacciones: z
    .number()
    .int()
    .describe('Row count, not money — plain JSON number.'),
});

/**
 * Response contract for `GET /api/ingestas`. The `aIngestaListItemDto()`
 * mapper is the sync guarantee this schema is checked against — see
 * `ingestas.schema.spec.ts`.
 */
export const ingestasResponseSchema = z
  .object({
    ingestas: z.array(ingestaListItemSchema),
  })
  .meta({
    id: 'IngestasListResponse',
    description: 'GET /api/ingestas — per-user ingesta list (US-004/US-018).',
  });

/**
 * Response contract for `GET /api/ingestas/{id}` (#143, screen 46): the
 * import (same shape as a list item), a summary of what it brought in, and
 * its movements (same shape as a `GET /api/movimientos` item). The
 * `aIngestaDetalleDto()` mapper is the sync guarantee — see
 * `ingestas.schema.spec.ts`.
 */
export const ingestaDetalleResponseSchema = z
  .object({
    ingesta: ingestaListItemSchema,
    resumen: z.object({
      desde: z
        .string()
        .nullable()
        .describe(
          'ISO-8601 UTC date of the earliest movement; null when the import brought none (FALLIDA).',
        ),
      hasta: z
        .string()
        .nullable()
        .describe(
          'ISO-8601 UTC date of the latest movement; null when the import brought none (FALLIDA).',
        ),
      totalCargos: z
        .string()
        .describe(
          'Sum of every cargo the import brought in, marked movements included. BigInt-safe decimal string.',
        ),
      totalAbonos: z
        .string()
        .describe(
          'Sum of every abono the import brought in, marked movements included. BigInt-safe decimal string.',
        ),
    }),
    transacciones: z
      .array(movimientoItemSchema)
      .describe(
        'Movements of this import, oldest first. Empty for a FALLIDA import.',
      ),
  })
  .meta({
    id: 'IngestaDetalleResponse',
    description:
      'GET /api/ingestas/{id} — one import of the user with what it brought in (#143).',
  });
