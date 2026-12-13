/**
 * TraspasoNoEncontradoError — the transfer does not exist or is not the
 * caller's. Both cases are one error (anti-enumeration, RNF-SEC-006).
 */
export class TraspasoNoEncontradoError extends Error {
  constructor() {
    super('El traspaso no existe o no pertenece al usuario autenticado.');
    this.name = 'TraspasoNoEncontradoError';
  }
}
