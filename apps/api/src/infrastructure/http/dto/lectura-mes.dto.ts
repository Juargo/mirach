import { ObtenerLecturaMesResult } from '../../../application/use-cases/obtener-lectura-mes.use-case';

/** Figures and text of the phrase of the month (VIS-03, VIS-17). */
export interface FraseMesDto {
  readonly texto: string;
  readonly bloque: string | null;
  readonly monto: string | null;
  readonly montoDesconocido: string | null;
  readonly desvioBp: number | null;
  readonly desvioDesconocidoBp: number | null;
}

/**
 * LecturaMesDto — HTTP contract of GET /api/resumen/lectura (#326).
 * Amounts are BigInt-safe decimal strings; basis points are plain numbers
 * (at most 10000 per block, far below 2^53).
 */
export interface LecturaMesDto {
  readonly periodo: string;
  readonly fechaInicio: string;
  readonly fechaFin: string;
  readonly datosHasta: string | null;
  readonly sinGastar: string | null;
  readonly cantidadDesconocido: number;
  readonly frase: FraseMesDto | null;
}

const aTexto = (monto: bigint | null): string | null =>
  monto === null ? null : String(monto);

const aNumero = (bp: bigint | null): number | null =>
  bp === null ? null : Number(bp);

export function aLecturaMesDto(
  resultado: ObtenerLecturaMesResult,
): LecturaMesDto {
  const { periodoMes, lectura, datosHasta, cantidadDesconocido } = resultado;
  const { frase } = lectura;
  return {
    periodo: periodoMes.valor,
    fechaInicio: periodoMes.fechaInicio,
    fechaFin: periodoMes.fechaFin,
    datosHasta:
      datosHasta === null ? null : datosHasta.toISOString().slice(0, 10),
    sinGastar: aTexto(lectura.sinGastar),
    cantidadDesconocido,
    frase:
      frase === null
        ? null
        : {
            texto: frase.texto,
            bloque: frase.bloque,
            monto: aTexto(frase.monto),
            montoDesconocido: aTexto(frase.montoDesconocido),
            desvioBp: aNumero(frase.desvioBp),
            desvioDesconocidoBp: aNumero(frase.desvioDesconocidoBp),
          },
  };
}
