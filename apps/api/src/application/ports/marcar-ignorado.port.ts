import { Result } from '../../shared/result';
import { TransaccionNoEncontradaError } from '../../domain/errors/transaccion-no-encontrada.error';

/** Result of marking or unmarking a movement as ignored (MOV-04). */
export interface MarcarIgnoradoResult {
  readonly id: string;
  readonly ignorado: boolean;
}

/**
 * IMarcarIgnoradoWriter — write port for MOV-04: an ignored movement stays
 * visible with a mark but no longer counts in totals or percentages.
 *
 * Contract: `marcar` MUST isolate by `userId` in the WHERE clause
 * (RNF-SEC-006), never in the application layer. A movement that does not
 * exist and one that belongs to another user are indistinguishable: both are
 * `Result.fail(TransaccionNoEncontradaError)` (anti-enumeration). Any
 * movement can be marked, imported or manual.
 */
export interface IMarcarIgnoradoWriter {
  marcar(
    userId: string,
    transaccionId: string,
    ignorado: boolean,
  ): Promise<Result<MarcarIgnoradoResult, TransaccionNoEncontradaError>>;
}
