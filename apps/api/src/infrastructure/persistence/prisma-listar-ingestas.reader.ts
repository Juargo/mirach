import { EstadoIngesta } from '@prisma/client';
import {
  IListarIngestasReader,
  IngestaEstado,
  IngestaResumen,
} from '../../application/ports/listar-ingestas.port';
import type { IIngestaPorIdReader } from '../../application/ports/detalle-ingesta.port';
import type { PrismaClient } from '@prisma/client';

/**
 * aIngestaEstado — narrowing en el LÍMITE de infraestructura (US-004,
 * design.md §4.1).
 *
 * El `EstadoIngesta` generado por Prisma es la unión de 3 valores
 * ('PENDIENTE' | 'PROCESADA' | 'FALLIDA') — la cláusula WHERE de abajo NO lo
 * estrecha a nivel de tipos. Este helper narrows en el boundary: es sound
 * porque el WHERE garantiza que solo llegan filas PROCESADA/FALLIDA, y falla
 * ALTO (lanza) en lugar de mentirle al sistema de tipos si esa garantía
 * alguna vez se viola. Lanzar acá está permitido — esto es infraestructura,
 * no domain/application (ADR-005).
 */
function aIngestaEstado(e: EstadoIngesta): IngestaEstado {
  if (e === 'PROCESADA' || e === 'FALLIDA') return e;
  throw new Error(`reader devolvió estado inesperado: ${e}`);
}

const SELECT_INGESTA = {
  id: true,
  banco: true,
  nombreArchivo: true,
  estado: true,
  motivoFallo: true,
  creadoEn: true,
  totalTransacciones: true,
} as const;

function aIngestaResumen(r: {
  id: string;
  banco: string | null;
  nombreArchivo: string;
  estado: EstadoIngesta;
  motivoFallo: string | null;
  creadoEn: Date;
  totalTransacciones: number | null;
}): IngestaResumen {
  return {
    id: r.id,
    banco: r.banco,
    nombreArchivo: r.nombreArchivo,
    estado: aIngestaEstado(r.estado),
    motivoFallo: r.motivoFallo,
    fecha: r.creadoEn,
    totalTransacciones: r.totalTransacciones ?? 0,
  };
}

/**
 * PrismaListarIngestasReader — implementación del port
 * IListarIngestasReader (US-004/US-018, design.md §4.1).
 *
 * `estado: { in: [PROCESADA, FALLIDA] }` (D7): el historial muestra AMBOS
 * desenlaces terminales — éxitos y fallos — y excluye cualquier PENDIENTE
 * huérfano legacy (nunca lo escribe el pipeline desde US-004).
 *
 * Aislamiento estructural por el `Ingesta.userId` DIRECTO (RNF-SEC-006,
 * design.md §4.1/D4) — no el join `account: { userId }` que usaba US-018.
 * Es el ÚNICO mecanismo capaz de aislar una fila FALLIDA sin `accountId`
 * (temprana, sin cuenta resuelta).
 */
export class PrismaListarIngestasReader
  implements IListarIngestasReader, IIngestaPorIdReader
{
  constructor(private readonly prisma: PrismaClient) {}

  async listarPorUsuario(userId: string): Promise<IngestaResumen[]> {
    const rows = await this.prisma.ingesta.findMany({
      where: {
        userId,
        estado: { in: [EstadoIngesta.PROCESADA, EstadoIngesta.FALLIDA] },
      },
      // Newest first; `id` breaks a `creadoEn` tie so the order never depends
      // on physical row order (contract: documented in the OpenAPI operation).
      orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
      select: SELECT_INGESTA,
    });

    return rows.map(aIngestaResumen);
  }

  /**
   * #143: one ingesta of the user, same isolation by the direct `userId` and
   * same terminal states as the list. Another user's id is `null`, exactly
   * like an unknown one (anti-enumeration).
   */
  async buscarPorId(
    userId: string,
    ingestaId: string,
  ): Promise<IngestaResumen | null> {
    const row = await this.prisma.ingesta.findFirst({
      where: {
        id: ingestaId,
        userId,
        estado: { in: [EstadoIngesta.PROCESADA, EstadoIngesta.FALLIDA] },
      },
      select: SELECT_INGESTA,
    });

    return row === null ? null : aIngestaResumen(row);
  }
}
