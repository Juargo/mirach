import { PeriodoMes } from '../../domain/value-objects/periodo-mes';

/** Facts of one month the reading needs beyond the bucket sums (#326). */
export interface DatosLecturaMes {
  /** Date of the last movement of the period; null when it has none (VIS-04). */
  readonly fechaUltimoMovimiento: Date | null;
  /** Movements of the period in "Desconocido", whatever their block (MOV-05). */
  readonly cantidadDesconocido: number;
  /** Spend of the period in the "Desconocido" of Gustos (VIS-17, rule 14). */
  readonly totalDesconocidoGustos: bigint;
}

/**
 * ILecturaMesReader — narrow port for the month reading (#326). Implementations
 * filter by `userId` in the query itself (RNF-SEC-006).
 */
export interface ILecturaMesReader {
  leer(userId: string, periodo: PeriodoMes): Promise<DatosLecturaMes>;
}
