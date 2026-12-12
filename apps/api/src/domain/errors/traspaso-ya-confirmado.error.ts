/** TraspasoYaConfirmadoError — one of the movements already belongs to a confirmed transfer (rule 4). */
export class TraspasoYaConfirmadoError extends Error {
  constructor() {
    super('Alguno de los movimientos ya forma parte de un traspaso.');
    this.name = 'TraspasoYaConfirmadoError';
  }
}
