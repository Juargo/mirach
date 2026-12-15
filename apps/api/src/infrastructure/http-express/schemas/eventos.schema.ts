import { z } from 'zod';

import {
  NombreEventoProducto,
  RESPUESTAS_TE_SIRVIO,
} from '../../../domain/value-objects/evento-producto';

/** Events per request; the apps send what they queued, in batches. */
export const MAX_EVENTOS_POR_LOTE = 50;

const ocurridoEnSchema = z.iso
  .datetime({ offset: true })
  .describe('When it happened on the device, ISO-8601.');

/**
 * One schema per event, all `.strict()`: properties only take values from
 * closed lists, so amounts, descriptions, emails and free text are rejected
 * (ADR-011 §2).
 */
const respuestaTeSirvioSchema = z
  .object({
    nombre: z.literal(NombreEventoProducto.RespuestaTeSirvio),
    ocurridoEn: ocurridoEnSchema,
    propiedades: z
      .object({
        respuesta: z
          .enum(RESPUESTAS_TE_SIRVIO as [string])
          .describe('The answer to «¿te sirvió?» (SOP-03).'),
      })
      .strict(),
  })
  .strict()
  .describe(
    'SOP-03: the answer to «¿te sirvió?» on the summary after confirming a statement.',
  );

/**
 * The only event today. With a second one this becomes
 * `z.discriminatedUnion('nombre', [...])`; the wire format of existing events
 * does not change. A single-member union would emit the contract's only
 * `oneOf`, which the generated Kotlin client handles poorly.
 */
export const eventoProductoSchema = respuestaTeSirvioSchema;

/** `POST /api/eventos`; `.strict()`: the user only comes from the session. */
export const eventosRequestSchema = z
  .object({
    eventos: z
      .array(eventoProductoSchema)
      .min(1)
      .max(MAX_EVENTOS_POR_LOTE)
      .describe(`1 to ${MAX_EVENTOS_POR_LOTE} events.`),
  })
  .strict();
