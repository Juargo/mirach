/**
 * TraspasoInvalidoError — the two movements do not meet the criteria of an
 * own-account transfer (rule 4): a charge and a credit of the same amount in
 * different accounts, at most 3 calendar days apart, neither ignored nor an
 * overdraft credit. The message never repeats amounts.
 */
export class TraspasoInvalidoError extends Error {
  constructor() {
    super(
      'Los movimientos no cumplen los criterios de un traspaso entre cuentas propias.',
    );
    this.name = 'TraspasoInvalidoError';
  }
}
