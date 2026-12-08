import { Result } from '../../shared/result';
import { PeriodoInvalidoError } from '../../domain/errors/periodo-invalido.error';
import {
  LecturaMes,
  calcularLecturaMes,
} from '../../domain/value-objects/lectura-mes';
import { PeriodoMes } from '../../domain/value-objects/periodo-mes';
import { ILecturaMesReader } from '../ports/lectura-mes.port';
import { CalcularResumenMesUseCase } from './calcular-resumen-mes.use-case';

export interface ObtenerLecturaMesResult {
  readonly periodoMes: PeriodoMes;
  readonly lectura: LecturaMes;
  /** Date of the last movement of the period; null when it has none. */
  readonly datosHasta: Date | null;
  readonly cantidadDesconocido: number;
}

/**
 * ObtenerLecturaMesUseCase — the month reading of the home screen (#326).
 *
 * Builds on CalcularResumenMesUseCase so the period and the figures are the
 * ones `GET /api/resumen` returns for the same request, then adds what only
 * the reading needs. Never throws.
 */
export class ObtenerLecturaMesUseCase {
  constructor(
    private readonly calcularResumenMes: CalcularResumenMesUseCase,
    private readonly reader: ILecturaMesReader,
  ) {}

  async execute(input: {
    userId: string;
    periodo: string | undefined;
  }): Promise<Result<ObtenerLecturaMesResult, PeriodoInvalidoError>> {
    const resumenResult = await this.calcularResumenMes.execute(input);
    if (resumenResult.isFail()) {
      return Result.fail(resumenResult.getError());
    }
    const { periodoMes, resumen } = resumenResult.getValue();

    const datos = await this.reader.leer(input.userId, periodoMes);

    return Result.ok({
      periodoMes,
      lectura: calcularLecturaMes(resumen, datos.totalDesconocidoGustos),
      datosHasta: datos.fechaUltimoMovimiento,
      cantidadDesconocido: datos.cantidadDesconocido,
    });
  }
}
