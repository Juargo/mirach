import { Result } from '../../shared/result';
import { PeriodoMes } from '../../domain/value-objects/periodo-mes';
import type {
  FilaTraspaso,
  ParDescartado,
} from '../../domain/value-objects/traspaso';
import { TraspasoYaConfirmadoError } from '../../domain/errors/traspaso-ya-confirmado.error';
import { TraspasoNoEncontradoError } from '../../domain/errors/traspaso-no-encontrado.error';

/** A candidate movement with what the suggestions show of it (plaintext description). */
export interface FilaTraspasoLeida extends FilaTraspaso {
  readonly descripcion: string;
  /** Bank name, or `'Manual'`. */
  readonly origen: string;
}

/** What the suggestions need: candidates near the period, which of them fall in it, and rejected pairs. */
export interface LecturaTraspaso {
  readonly filas: ReadonlyArray<FilaTraspasoLeida>;
  readonly idsEnPeriodo: ReadonlySet<string>;
  readonly descartados: ReadonlyArray<ParDescartado>;
}

/**
 * ITraspasoSugeridosReader — read port for rule 4 suggestions. Contract: every
 * query isolates by `userId` in its WHERE (RNF-SEC-006); candidates are rows
 * that are not ignored, not overdraft credits and not already in a transfer.
 */
export interface ITraspasoSugeridosReader {
  leer(userId: string, periodo: PeriodoMes): Promise<LecturaTraspaso>;
}

/**
 * ITraspasoWriter — write port for rule 4. `buscarFilas` returns only the rows
 * of `userId` (others are indistinguishable from missing ones); `crear` maps a
 * unique violation to `TraspasoYaConfirmadoError`; `descartar` is idempotent.
 */
export interface ITraspasoWriter {
  buscarFilas(
    userId: string,
    ids: ReadonlyArray<string>,
  ): Promise<ReadonlyArray<FilaTraspaso>>;
  crear(
    cargoId: string,
    abonoId: string,
  ): Promise<Result<{ id: string }, TraspasoYaConfirmadoError>>;
  deshacer(
    userId: string,
    traspasoId: string,
  ): Promise<Result<void, TraspasoNoEncontradoError>>;
  descartar(cargoId: string, abonoId: string): Promise<void>;
}
