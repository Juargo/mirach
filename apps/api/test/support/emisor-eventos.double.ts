import type { IEmisorEventos } from '../../src/application/ports/emisor-eventos.port';
import type { EmisionEventoServidor } from '../../src/domain/value-objects/evento-producto';

/** EmisorEventosEnMemoria — doble de `IEmisorEventos`: guarda lo emitido. */
export class EmisorEventosEnMemoria implements IEmisorEventos {
  readonly emitidos: EmisionEventoServidor[] = [];

  emitir(emision: EmisionEventoServidor): void {
    this.emitidos.push(emision);
  }
}
