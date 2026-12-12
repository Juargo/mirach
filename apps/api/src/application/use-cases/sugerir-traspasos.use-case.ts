import { Result } from '../../shared/result';
import { PeriodoInvalidoError } from '../../domain/errors/periodo-invalido.error';
import { sugerirTraspasos } from '../../domain/value-objects/traspaso';
import type {
  FilaTraspasoLeida,
  ITraspasoSugeridosReader,
} from '../ports/traspaso.port';
import { IPerfilPresupuestoReader } from '../ports/perfil-presupuesto.port';
import { IUltimoPeriodoConDatosReader } from '../ports/ultimo-periodo-con-datos.port';
import { resolverPeriodo } from './resolver-periodo';

/** One side of a suggested pair. */
export interface LadoTraspasoSugerido {
  readonly id: string;
  readonly fecha: Date;
  readonly descripcion: string;
  readonly monto: bigint;
  readonly origen: string;
}

export interface TraspasoSugerido {
  readonly cargo: LadoTraspasoSugerido;
  readonly abono: LadoTraspasoSugerido;
}

export interface SugerirTraspasosResult {
  readonly periodo: string;
  readonly sugerencias: ReadonlyArray<TraspasoSugerido>;
}

function lado(fila: FilaTraspasoLeida, monto: bigint): LadoTraspasoSugerido {
  return {
    id: fila.id,
    fecha: fila.fecha,
    descripcion: fila.descripcion,
    monto,
    origen: fila.origen,
  };
}

/**
 * SugerirTraspasosUseCase — rule 4: the pairs of movements that look like a
 * transfer between the user's own accounts, for the user to confirm. The
 * pair criteria and the one-suggestion-per-movement selection live in the
 * domain (`sugerirTraspasos`); this only resolves the period (with the
 * user's cut-off day, like the other month endpoints) and projects the rows.
 */
export class SugerirTraspasosUseCase {
  constructor(
    private readonly reader: ITraspasoSugeridosReader,
    private readonly ultimoPeriodoReader: IUltimoPeriodoConDatosReader,
    private readonly perfilReader: IPerfilPresupuestoReader,
  ) {}

  async execute(input: {
    userId: string;
    periodo: string | undefined;
  }): Promise<Result<SugerirTraspasosResult, PeriodoInvalidoError>> {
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
    const periodo = periodoResult.getValue();

    const lectura = await this.reader.leer(input.userId, periodo);
    const pares = sugerirTraspasos(
      lectura.filas,
      lectura.descartados,
      lectura.idsEnPeriodo,
    );
    const sugerencias = pares.map((par) => ({
      cargo: lado(par.cargo, par.cargo.cargo),
      abono: lado(par.abono, par.abono.abono),
    }));

    return Result.ok({ periodo: periodo.valor, sugerencias });
  }
}
