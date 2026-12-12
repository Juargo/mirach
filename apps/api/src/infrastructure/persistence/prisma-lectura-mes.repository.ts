import type { PrismaClient } from '@prisma/client';
import {
  DatosLecturaMes,
  ILecturaMesReader,
} from '../../application/ports/lectura-mes.port';
import { Bucket } from '../../domain/value-objects/bucket';
import { PeriodoMes } from '../../domain/value-objects/periodo-mes';
import { resolverBucket } from './bucket-ids';
import { SIN_TRASPASO } from './traspaso-filtro';

/**
 * PrismaLecturaMesRepository — facts for the month reading (#326): the date of
 * the last movement and what sits in "Desconocido".
 *
 * User isolation is structural: `account: { userId }` in the WHERE clause.
 * Both queries run in one `$transaction` (one snapshot) over the plain period
 * `[desde, hasta)`: the income tolerance window of a cut-off day (#111) is
 * left out so «Datos hasta» never falls outside the month the app shows.
 *
 * "Desconocido" is the internal category (`esInterna`), not a name, plus the
 * rows with neither block nor category, which the other readers already show
 * as the "Desconocido" of Gustos (`buscarCategoriaDesconocidaDeseos`).
 */
export class PrismaLecturaMesRepository implements ILecturaMesReader {
  constructor(private readonly prisma: PrismaClient) {}

  async leer(userId: string, periodo: PeriodoMes): Promise<DatosLecturaMes> {
    const where = {
      account: { userId }, // USER ISOLATION — structural
      fecha: { gte: periodo.desde, lt: periodo.hasta },
    };

    // Bound to constants first so the `$transaction` tuple keeps each result
    // type (same pattern as PrismaResumenMesRepository).
    const queryUltimo = this.prisma.transaccion.aggregate({
      where,
      _max: { fecha: true },
    });
    const queryDesconocido = this.prisma.transaccion.groupBy({
      by: ['bucketId'],
      where: {
        ...where,
        ignorado: false, // MOV-04: an ignored movement is not left to classify
        ...SIN_TRASPASO, // rule 4: a confirmed own transfer is not spending to classify
        OR: [
          { categoria: { esInterna: true } },
          { categoriaId: null, bucketId: null },
        ],
      },
      _sum: { cargo: true },
      _count: { _all: true },
    });
    const [ultimo, grupos] = await this.prisma.$transaction([
      queryUltimo,
      queryDesconocido,
    ]);

    let cantidadDesconocido = 0;
    let totalDesconocidoGustos = 0n;
    for (const grupo of grupos) {
      cantidadDesconocido += grupo._count._all;
      if (resolverBucket(grupo.bucketId) === Bucket.Deseos) {
        totalDesconocidoGustos += grupo._sum.cargo ?? 0n;
      }
    }

    return {
      fechaUltimoMovimiento: ultimo._max.fecha,
      cantidadDesconocido,
      totalDesconocidoGustos,
    };
  }
}
