import type { PrismaClient } from '@prisma/client';

import type {
  ISuscripcionesPorVencerReader,
  SuscripcionPorVencer,
} from '../../application/ports/suscripciones-por-vencer-reader.port';
import { EstadoSuscripcion } from '../../domain/value-objects/plan';

/**
 * PrismaSuscripcionesPorVencerReader — read by the daily reconciliation job,
 * not by a user request, so it is not scoped by `userId`. It selects only what
 * the job needs.
 */
export class PrismaSuscripcionesPorVencerReader implements ISuscripcionesPorVencerReader {
  constructor(private readonly prisma: PrismaClient) {}

  async entre(desde: Date, hasta: Date): Promise<SuscripcionPorVencer[]> {
    const filas = await this.prisma.suscripcion.findMany({
      where: {
        venceEn: { gte: desde, lte: hasta },
        estado: { not: EstadoSuscripcion.Vencida },
      },
      select: { userId: true, estado: true, producto: true, venceEn: true },
      orderBy: [{ venceEn: 'asc' }, { userId: 'asc' }],
    });
    return filas.map((fila) => ({
      userId: fila.userId,
      estado: fila.estado as EstadoSuscripcion,
      producto: fila.producto,
      venceEn: fila.venceEn,
    }));
  }
}
