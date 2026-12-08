import { z } from 'zod';
import { fechasPeriodoShape } from './periodo-fechas.schema';

const montoSchema = z
  .string()
  .describe(
    'BigInt-safe decimal string amount in pesos (never a JSON number).',
  );

const fraseMesSchema = z
  .object({
    texto: z
      .string()
      .describe(
        'The phrase of the month, worded by the API in Spanish and in money, ready to show. Examples: "Vas dentro de lo que te propusiste en todo.", "Gastaste $80.000 más de lo que te propusiste en gustos. $50.000 son movimientos sin clasificar.", "Ahorraste $60.000 menos de lo que te propusiste.".',
      ),
    bloque: z
      .string()
      .nullable()
      .describe(
        'Bucket name (Bucket domain enum value, as in `buckets[].bucket` of GET /api/resumen) of the block the phrase is about: the one that defines `estadoMes` of GET /api/resumen. Among several tied at the worst state it is the one furthest from its goal in pesos, then the order Necesidades, Deseos, Ahorro. null when the month is bien.',
      ),
    monto: montoSchema
      .nullable()
      .describe(
        'How far `bloque` is from its goal, in pesos: spent above the goal for Necesidades and Deseos, saved below it for Ahorro. Always at least 1. null when `bloque` is null.',
      ),
    montoDesconocido: montoSchema
      .nullable()
      .describe(
        'Part of `monto` that sits in "Desconocido" (VIS-17), never above `monto`. null unless `bloque` is Deseos and the period has spend in its "Desconocido".',
      ),
    desvioBp: z
      .number()
      .int()
      .nullable()
      .describe(
        'The deviation of `bloque` from its goal in basis points of the income base (800 = 8 points). null when `bloque` is null.',
      ),
    desvioDesconocidoBp: z
      .number()
      .int()
      .nullable()
      .describe(
        'Part of `desvioBp` that comes from "Desconocido", never above it. null whenever `montoDesconocido` is null.',
      ),
  })
  .meta({ id: 'FraseMes' });

/**
 * Response contract of `GET /api/resumen/lectura` (mirrors `LecturaMesDto`).
 * A separate endpoint, not new fields of `GET /api/resumen`: the installed
 * iOS builds reject any unknown field of that response (#238).
 */
export const lecturaMesResponseSchema = z
  .object({
    periodo: z.string().describe('Resolved period, format YYYY-MM.'),
    ...fechasPeriodoShape,
    datosHasta: z
      .string()
      .nullable()
      .describe(
        'Date of the last movement between `fechaInicio` and `fechaFin`, YYYY-MM-DD (VIS-04). null when the period has no movements.',
      ),
    sinGastar: montoSchema
      .nullable()
      .describe(
        'Income base (`totalIngreso` of GET /api/resumen) minus the sum of the three blocks; "0" when they add up to more than the income. null when the month has no income base.',
      ),
    cantidadDesconocido: z
      .number()
      .int()
      .min(0)
      .describe(
        'Movements of the period in "Desconocido", whatever their block (MOV-05).',
      ),
    frase: fraseMesSchema
      .nullable()
      .describe('null when the month has no income base.'),
  })
  .meta({
    id: 'LecturaMesResponse',
    description:
      'GET /api/resumen/lectura — what the home screen says about a month (issue #326).',
  });
