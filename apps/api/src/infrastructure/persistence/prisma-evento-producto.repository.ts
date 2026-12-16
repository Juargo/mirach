import type { PrismaClient } from '@prisma/client';
import type { IEventoProductoRepository } from '../../application/ports/evento-producto-repository.port';
import type { IPurgaEventos } from '../../application/ports/purga-eventos.port';
import type {
  ContextoEventos,
  EventoProducto,
  EventoServidor,
} from '../../domain/value-objects/evento-producto';

/**
 * PrismaEventoProductoRepository — one `createMany` per batch, so a batch is
 * stored whole or not at all. The CHECKs on `nombre` and `plataforma` back up
 * the Zod validation of the route. It also deletes the events past their
 * retention, by the `ocurridoEn` index.
 */
export class PrismaEventoProductoRepository
  implements IEventoProductoRepository, IPurgaEventos
{
  constructor(private readonly prisma: PrismaClient) {}

  async registrar(
    userId: string,
    contexto: ContextoEventos,
    eventos: readonly EventoProducto[],
  ): Promise<void> {
    await this.prisma.eventoProducto.createMany({
      data: eventos.map((evento) => ({
        userId,
        nombre: evento.nombre,
        ocurridoEn: evento.ocurridoEn,
        plataforma: contexto.plataforma ?? null,
        versionApp: contexto.versionApp ?? null,
        propiedades: { ...evento.propiedades },
      })),
    });
  }

  async registrarDelServidor(
    userId: string | null,
    evento: EventoServidor,
    ocurridoEn: Date,
  ): Promise<void> {
    await this.prisma.eventoProducto.create({
      data: {
        userId,
        nombre: evento.nombre,
        ocurridoEn,
        plataforma: null,
        versionApp: null,
        propiedades: { ...evento.propiedades },
      },
    });
  }

  async borrarAnterioresA(corte: Date): Promise<number> {
    const { count } = await this.prisma.eventoProducto.deleteMany({
      where: { ocurridoEn: { lt: corte } },
    });
    return count;
  }
}
