import { Result } from '../../shared/result';
import { PeriodoInvalidoError } from '../../domain/errors/periodo-invalido.error';
import { ResumenMes } from '../../domain/value-objects/resumen-mes';
import { PeriodoMes } from '../../domain/value-objects/periodo-mes';
import { IResumenMesReader } from '../ports/resumen-mes.port';
import { IUltimoPeriodoConDatosReader } from '../ports/ultimo-periodo-con-datos.port';
import { ILogger } from '../ports/logger.port';
import { IPerfilPresupuestoReader } from '../ports/perfil-presupuesto.port';
import { construirResumenMesDesdeFilas } from './resumen-mes-assembly';
import { resolverPeriodo } from './resolver-periodo';

/** Tipo de retorno del use case en caso de éxito — mirrors US-014 pattern. */
export interface CalcularResumenMesResult {
  readonly periodo: string;
  /** The resolved financial month (#111): its start and end dates. */
  readonly periodoMes: PeriodoMes;
  readonly resumen: ResumenMes;
}

/**
 * CalcularResumenMesUseCase — use case de lectura para US-015.
 *
 * Orquesta la validación del período, la consulta al reader, y la construcción
 * del ResumenMes VO con los porcentajes 50/30/20 calculados en BigInt.
 *
 * Flow:
 *   1. Resolve periodo via resolverPeriodo: absent → user's latest month
 *      with data (fallback PeriodoMes.actual() if none); present → PeriodoMes.crear()
 *   2. Call reader.sumarPorBucket(userId, periodoVO)
 *   3. Extract totalIngreso from Ingreso row's totalAbono (0n if absent)
 *   4. For each spend bucket: total = totalCargo − totalAbono, floored at
 *      0n (rule 5: a refund subtracts from its bucket; 0n if absent)
 *   5. Build ResumenMes.crear(...) → VO computes percentages via helper
 *   6. Return Result.ok({ periodo, resumen })
 *
 * Never throws. Never imports from infrastructure.
 */
export class CalcularResumenMesUseCase {
  constructor(
    private readonly reader: IResumenMesReader,
    private readonly ultimoPeriodoReader: IUltimoPeriodoConDatosReader,
    private readonly logger: ILogger,
    private readonly perfilReader: IPerfilPresupuestoReader,
  ) {}

  async execute(input: {
    userId: string;
    periodo: string | undefined;
  }): Promise<Result<CalcularResumenMesResult, PeriodoInvalidoError>> {
    // The cut-off day of the user's financial month (#111) defines the period.
    const perfil = await this.perfilReader.obtener(input.userId);
    const periodoResult = await resolverPeriodo(
      this.ultimoPeriodoReader,
      input.userId,
      input.periodo,
      perfil.mesFinanciero.diaCorte,
    );
    if (periodoResult.isFail()) {
      return Result.fail(periodoResult.getError());
    }
    const periodoVO = periodoResult.getValue();

    const rows = await this.reader.sumarPorBucket(input.userId, periodoVO);
    // Counts only — never amounts (ADR-013). Row count reflects how many of
    // the up-to-5 bucket-sum rows the reader returned for this period.
    this.logger.debug('calcular-resumen-mes: repo fetch', {
      userId: input.userId,
      periodo: periodoVO.valor,
      rows: rows.length,
    });

    const resumen = construirResumenMesDesdeFilas(
      rows,
      perfil.metas,
      perfil.mesFinanciero.ingresoDeclarado,
    );
    this.logger.debug('calcular-resumen-mes: computed', {
      periodo: periodoVO.valor,
      estadoGlobal: resumen.estadoGlobal,
      bucketsConDatos: resumen.buckets.filter((b) => b.total > 0n).length,
    });

    return Result.ok({
      periodo: periodoVO.valor,
      periodoMes: periodoVO,
      resumen,
    });
  }
}
