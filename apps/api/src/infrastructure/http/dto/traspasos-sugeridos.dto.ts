import type {
  LadoTraspasoSugerido,
  SugerirTraspasosResult,
} from '../../../application/use-cases/sugerir-traspasos.use-case';

/** Wire shape of one side of a suggested transfer; amounts are BigInt-safe strings. */
export interface LadoTraspasoSugeridoDto {
  readonly id: string;
  readonly fecha: string;
  readonly descripcion: string;
  readonly monto: string;
  readonly origen: string;
}

/** Contract of `GET /api/traspasos/sugeridos` (rule 4). */
export interface TraspasosSugeridosDto {
  readonly periodo: string;
  readonly sugerencias: ReadonlyArray<{
    readonly cargo: LadoTraspasoSugeridoDto;
    readonly abono: LadoTraspasoSugeridoDto;
  }>;
}

function aLadoDto(lado: LadoTraspasoSugerido): LadoTraspasoSugeridoDto {
  return {
    id: lado.id,
    fecha: lado.fecha.toISOString(),
    descripcion: lado.descripcion,
    monto: String(lado.monto),
    origen: lado.origen,
  };
}

export function aTraspasosSugeridosDto(
  result: SugerirTraspasosResult,
): TraspasosSugeridosDto {
  return {
    periodo: result.periodo,
    sugerencias: result.sugerencias.map((s) => ({
      cargo: aLadoDto(s.cargo),
      abono: aLadoDto(s.abono),
    })),
  };
}
