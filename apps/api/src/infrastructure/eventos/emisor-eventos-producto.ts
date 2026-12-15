import type { IEmisorEventos } from '../../application/ports/emisor-eventos.port';
import type { IEventoProductoRepository } from '../../application/ports/evento-producto-repository.port';
import type { ILogger } from '../../application/ports/logger.port';
import type { IReloj } from '../../application/ports/reloj.port';
import type { ITareasEnSegundoPlano } from '../../application/ports/tareas-en-segundo-plano.port';
import type { EmisionEventoServidor } from '../../domain/value-objects/evento-producto';
import { eventoServidorSchema } from './evento-servidor.schema';

/**
 * EmisorEventosProducto — stamps the event with the clock and stores it in the
 * background, after the response (#389). An event that fails its schema or its
 * insert is dropped with a warn naming only the event; the use case never
 * learns of it.
 */
export class EmisorEventosProducto implements IEmisorEventos {
  constructor(
    private readonly repositorio: IEventoProductoRepository,
    private readonly tareas: ITareasEnSegundoPlano,
    private readonly reloj: IReloj,
    private readonly logger: ILogger,
  ) {}

  emitir({ userId, evento }: EmisionEventoServidor): void {
    const ocurridoEn = this.reloj.ahora();
    this.tareas.programar(async () => {
      if (!eventoServidorSchema.safeParse(evento).success) {
        this.logger.warn('evento de producto inválido', {
          nombre: evento.nombre,
        });
        return;
      }
      try {
        await this.repositorio.registrarDelServidor(userId, evento, ocurridoEn);
      } catch (err) {
        this.logger.warn('evento de producto no registrado', {
          nombre: evento.nombre,
          errorName: err instanceof Error ? err.name : 'UnknownError',
        });
      }
    });
  }
}
