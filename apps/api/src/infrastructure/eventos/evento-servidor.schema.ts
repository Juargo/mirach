import { z } from 'zod';

import { TIPOS_CONSENTIMIENTO } from '../../domain/value-objects/consentimiento';
import {
  CAMBIOS_PERFIL,
  CODIGOS_FALLA_INGESTA,
  ETAPAS_INGESTA,
  FORMATOS_CARTOLA,
  METODOS_ALTA,
  NombreEventoProducto,
} from '../../domain/value-objects/evento-producto';
import { BancoConocido } from '../../domain/value-objects/nombre-banco';
import {
  PERFIL_PERSONALIZADO,
  PERFILES_PREDEFINIDOS,
} from '../../domain/value-objects/perfil-presupuesto';

const PERFILES: [string, ...string[]] = [
  PERFIL_PERSONALIZADO,
  ...Object.keys(PERFILES_PREDEFINIDOS),
];

/**
 * One `.strict()` schema per event the API emits (ADR-011 §2, #389). The
 * emitter validates every event before storing it: properties only take values
 * from closed lists, so an amount, an email or free text never reaches the
 * table even if a use case passes one.
 */
const cuentaCreadaSchema = z
  .object({
    nombre: z.literal(NombreEventoProducto.CuentaCreada),
    propiedades: z
      .object({ metodo: z.enum(METODOS_ALTA as [string, ...string[]]) })
      .strict(),
  })
  .strict();

const consentimientoAceptadoSchema = z
  .object({
    nombre: z.literal(NombreEventoProducto.ConsentimientoAceptado),
    propiedades: z
      .object({ tipo: z.enum(TIPOS_CONSENTIMIENTO as [string, ...string[]]) })
      .strict(),
  })
  .strict();

const perfilCambiadoSchema = z
  .object({
    nombre: z.literal(NombreEventoProducto.PerfilCambiado),
    propiedades: z
      .object({
        perfil: z.enum(PERFILES),
        cambios: z
          .array(z.enum(CAMBIOS_PERFIL as [string, ...string[]]))
          .min(1),
      })
      .strict(),
  })
  .strict();

const bancoSchema = z.enum(BancoConocido);
const formatoSchema = z.enum(FORMATOS_CARTOLA as [string, ...string[]]);
// Capped at the PostgreSQL integer range: the KPI views cast the counts to int.
const conteoSchema = z.number().int().nonnegative().max(2_147_483_647);

const ingestaPreviewSchema = z
  .object({
    nombre: z.literal(NombreEventoProducto.IngestaPreview),
    propiedades: z
      .object({ banco: bancoSchema, formato: formatoSchema })
      .strict(),
  })
  .strict();

const ingestaConfirmadaSchema = z
  .object({
    nombre: z.literal(NombreEventoProducto.IngestaConfirmada),
    propiedades: z
      .object({
        banco: bancoSchema,
        formato: formatoSchema,
        movimientos: conteoSchema,
        desconocidos: conteoSchema,
      })
      .strict()
      .refine((p) => p.desconocidos <= p.movimientos),
  })
  .strict();

const ingestaFallidaSchema = z
  .object({
    nombre: z.literal(NombreEventoProducto.IngestaFallida),
    propiedades: z
      .object({
        etapa: z.enum(ETAPAS_INGESTA as [string, ...string[]]),
        codigo: z.enum(CODIGOS_FALLA_INGESTA as [string, ...string[]]),
        banco: bancoSchema.optional(),
        formato: formatoSchema.optional(),
      })
      .strict(),
  })
  .strict();

const cuentaEliminadaSchema = z
  .object({
    nombre: z.literal(NombreEventoProducto.CuentaEliminada),
    propiedades: z.object({}).strict(),
  })
  .strict();

export const eventoServidorSchema = z.discriminatedUnion('nombre', [
  cuentaCreadaSchema,
  consentimientoAceptadoSchema,
  ingestaPreviewSchema,
  ingestaConfirmadaSchema,
  ingestaFallidaSchema,
  perfilCambiadoSchema,
  cuentaEliminadaSchema,
]);
