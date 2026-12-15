import { z } from 'zod';

import { NombreEventoProducto } from '../../domain/value-objects/evento-producto';

/**
 * One `.strict()` schema per event the API emits (ADR-011 §2, #389). The
 * emitter validates every event before storing it: properties only take values
 * from closed lists, so an amount, an email or free text never reaches the
 * table even if a use case passes one.
 */
const cuentaEliminadaSchema = z
  .object({
    nombre: z.literal(NombreEventoProducto.CuentaEliminada),
    propiedades: z.object({}).strict(),
  })
  .strict();

export const eventoServidorSchema = z.discriminatedUnion('nombre', [
  cuentaEliminadaSchema,
]);
