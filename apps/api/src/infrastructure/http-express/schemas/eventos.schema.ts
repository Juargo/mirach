import { z } from 'zod';

import {
  NombreEventoProducto,
  ORIGENES_GUIA_BANCO,
  PASOS_ONBOARDING,
  RESPUESTAS_TE_SIRVIO,
} from '../../../domain/value-objects/evento-producto';
import { BancoConocido } from '../../../domain/value-objects/nombre-banco';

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
  .meta({
    id: 'EventoRespuestaTeSirvio',
    description:
      'SOP-03: the answer to «¿te sirvió?» on the summary after confirming a statement.',
  });

const resumenVistoSchema = z
  .object({
    nombre: z.literal(NombreEventoProducto.ResumenVisto),
    ocurridoEn: ocurridoEnSchema,
    propiedades: z
      .object({
        conDatos: z
          .boolean()
          .describe('Whether the month was shown with data, not as empty.'),
      })
      .strict(),
  })
  .strict()
  .meta({
    id: 'EventoResumenVisto',
    description:
      'A month of the summary was loaded: on opening it and on changing month, not on refresh.',
  });

const onboardingPasoSchema = z
  .object({
    nombre: z.literal(NombreEventoProducto.OnboardingPaso),
    ocurridoEn: ocurridoEnSchema,
    propiedades: z
      .object({
        paso: z
          .enum(PASOS_ONBOARDING as [string])
          .describe('The onboarding step shown (PER-01).'),
      })
      .strict(),
  })
  .strict()
  .meta({
    id: 'EventoOnboardingPaso',
    description: 'An onboarding step was shown.',
  });

const guiaBancoAbiertaSchema = z
  .object({
    nombre: z.literal(NombreEventoProducto.GuiaBancoAbierta),
    ocurridoEn: ocurridoEnSchema,
    propiedades: z
      .object({
        banco: z
          .enum(BancoConocido)
          .describe('The bank whose guide was opened.'),
        origen: z
          .enum(ORIGENES_GUIA_BANCO as [string])
          .describe('Opened from Help or from uploading a statement.'),
      })
      .strict(),
  })
  .strict()
  .meta({
    id: 'EventoGuiaBancoAbierta',
    description:
      "The steps of one bank's statement guide were opened (IMP-08).",
  });

/**
 * The events an app may send, told apart by `nombre`. Server events (#389)
 * are not here: only the API emits them.
 */
export const eventoProductoSchema = z
  .discriminatedUnion('nombre', [
    respuestaTeSirvioSchema,
    resumenVistoSchema,
    onboardingPasoSchema,
    guiaBancoAbiertaSchema,
  ])
  .meta({ id: 'EventoApp' });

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
