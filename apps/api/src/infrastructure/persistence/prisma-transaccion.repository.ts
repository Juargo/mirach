import { Transaccion } from '../../domain/value-objects/transaccion';
import { ICryptoService } from '../../application/ports/crypto-service.port';
import type { PrismaClient } from '@prisma/client';
import { ITransaccionRepository } from '../../application/ports/transaccion-repository.port';
import { aDominio } from './transaccion.mapper';

/**
 * PrismaTransaccionRepository — implementación Prisma del lado de lectura.
 *
 * Lee las transacciones persistidas de una Ingesta, acotadas a su dueño
 * (`account: { userId }` en el WHERE, RNF-SEC-006), y las mapea de vuelta al
 * dominio (BigInt→number con guardas, descifrado vía crypto). Devuelve las
 * filas en orden de creación.
 */
export class PrismaTransaccionRepository implements ITransaccionRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly crypto: ICryptoService,
  ) {}

  async findByIngesta(
    ingestaId: string,
    userId: string,
  ): Promise<ReadonlyArray<Transaccion>> {
    const rows = await this.prisma.transaccion.findMany({
      where: { ingestaId, account: { userId } },
      orderBy: { creadoEn: 'asc' },
    });

    return rows.map((row) =>
      aDominio(
        {
          fecha: row.fecha,
          descripcion: row.descripcion,
          cargo: row.cargo,
          abono: row.abono,
          bucketId: row.bucketId,
          // US-057 D-11: categoriaId is a read-through field (not used by aDominio
          // to reconstruct the Transaccion VO, but required by TransaccionPersistencia).
          categoriaId: row.categoriaId,
        },
        this.crypto,
      ),
    );
  }
}
