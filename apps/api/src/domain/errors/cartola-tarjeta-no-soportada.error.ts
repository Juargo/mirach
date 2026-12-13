/**
 * CartolaTarjetaNoSoportadaError — error de dominio.
 *
 * Se devuelve cuando el archivo es un estado de cuenta de tarjeta de crédito.
 * La v1 no los lee (IMP-02, regla 3): se rechaza explicando el motivo y sin
 * guardar nada, ni siquiera una ingesta FALLIDA.
 */
export class CartolaTarjetaNoSoportadaError extends Error {
  constructor(nombreArchivo: string) {
    super(
      `El archivo "${nombreArchivo}" es un estado de cuenta de tarjeta de crédito. ` +
        `Mirach todavía no los lee: sube la cartola de tu cuenta corriente, cuenta vista o CuentaRUT.`,
    );
    this.name = 'CartolaTarjetaNoSoportadaError';
  }
}
