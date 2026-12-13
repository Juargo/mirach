import { z } from 'zod';

/**
 * Contracts of the own-account transfer endpoints (rule 4). TRANSPORT SHAPE
 * ONLY (layer-honesty gate): the pair criteria and the period format are
 * domain rules and are not duplicated here.
 */

/** Query of `GET /api/traspasos/sugeridos`. */
export const traspasosSugeridosQuerySchema = z.object({
  periodo: z
    .string()
    .optional()
    .describe(
      'Month period, format YYYY-MM (e.g. 2026-07), resolved with the cut-off day of the user like the other month endpoints. Absent defaults to the latest month with at least one transaction for this user. Format is validated by the domain, not this schema.',
    ),
});

const ladoSchema = z
  .object({
    id: z.string().describe('Movement id.'),
    fecha: z.string().describe('ISO-8601 UTC timestamp.'),
    descripcion: z.string(),
    monto: z
      .string()
      .describe('BigInt-safe decimal string amount (never a JSON number).'),
    origen: z
      .string()
      .describe("Bank name verbatim, or 'Manual' for a manual movement."),
  })
  .strict();

/** Response of `GET /api/traspasos/sugeridos` (mirrors `TraspasosSugeridosDto`). */
export const traspasosSugeridosResponseSchema = z
  .object({
    periodo: z.string().describe('Resolved period, format YYYY-MM.'),
    sugerencias: z.array(
      z
        .object({
          cargo: ladoSchema.describe('The charge: the money that left.'),
          abono: ladoSchema.describe('The credit: the money that arrived.'),
        })
        .strict(),
    ),
  })
  .strict()
  .meta({
    id: 'TraspasosSugeridosResponse',
    description:
      'GET /api/traspasos/sugeridos — pairs of movements that look like a transfer between own accounts (rule 4). A movement appears in at most one suggestion.',
  });

/** Body of `POST /api/traspasos` and `POST /api/traspasos/descartados`. */
export const traspasoParRequestSchema = z
  .object({
    cargoId: z.string().min(1).describe('Id of the charge movement.'),
    abonoId: z.string().min(1).describe('Id of the credit movement.'),
  })
  .meta({
    id: 'TraspasoParRequest',
    description:
      'A charge and a credit to confirm as a transfer, or to discard as a suggestion (rule 4).',
  });

/** Response of `POST /api/traspasos`. */
export const traspasoCreadoResponseSchema = z
  .object({ id: z.string().describe('Transfer id, to undo it later.') })
  .meta({
    id: 'TraspasoCreadoResponse',
    description: 'POST /api/traspasos — the confirmed transfer (rule 4).',
  });

/** Path of `DELETE /api/traspasos/{id}`. */
export const traspasoPathParamsSchema = z.object({
  id: z.string().describe('Transfer id (raw path param).'),
});
