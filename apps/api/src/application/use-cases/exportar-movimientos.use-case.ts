import { Result } from '../../shared/result';
import type { MovimientoMesRow } from '../ports/movimientos-mes.port';
import type { IExportarMovimientosReader } from '../ports/exportar-movimientos.port';
import type { ILogger } from '../ports/logger.port';

/**
 * ExportarMovimientosUseCase — PRI-04 (#327). Returns every movement of the
 * user, on every plan and outside the free-plan window too. The file format
 * belongs to the HTTP layer; this use case only decides what is exported.
 */
export class ExportarMovimientosUseCase {
  constructor(
    private readonly reader: IExportarMovimientosReader,
    private readonly logger: ILogger,
  ) {}

  async execute(input: {
    userId: string;
  }): Promise<Result<ReadonlyArray<MovimientoMesRow>, never>> {
    const filas = await this.reader.findTodos(input.userId);
    // Counts only — never montos/descripcion/numeroCuenta (ADR-009).
    this.logger.info('exportar-movimientos: export', {
      userId: input.userId,
      filas: filas.length,
    });
    return Result.ok(filas);
  }
}
