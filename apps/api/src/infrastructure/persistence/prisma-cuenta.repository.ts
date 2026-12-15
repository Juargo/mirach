import { Prisma, type PrismaClient } from '@prisma/client';
import { ICuentaRepository } from '../../application/ports/cuenta-repository.port';

/**
 * PrismaCuentaRepository — borra una cuenta completa en UNA `$transaction`
 * (forma array). Ninguna relación de `User` hace cascade, así que el orden
 * respeta las FKs (el mismo que usó la limpieza demo ya retirada):
 *
 * Session → Consentimiento → Suscripcion → PermisoPlan → EventoProducto →
 * Transaccion (vía `Account.userId`) → Ingesta
 * (`Transaccion.ingesta` y `Ingesta.account` son Restrict) →
 * PatronClasificacion (FK compuesta a Categoria) → Categoria → Account → User.
 *
 * `BucketPresupuesto` es catálogo global (sin dueño): no se toca. Todo
 * `deleteMany` está acotado por `userId` (RNF-SEC-006) y `deleteMany` no
 * lanza si no hay filas, lo que hace el borrado idempotente. No captura
 * errores de infraestructura: propagan hacia `errorMiddleware` (500) y la
 * transacción no deja un borrado a medias.
 */
export class PrismaCuentaRepository implements ICuentaRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async eliminar(userId: string): Promise<void> {
    await this.prisma.$transaction([
      // Same first lock as the store webhook and the account merge: without
      // it, a webhook that holds the `User` row and waits for `Suscripcion`
      // deadlocks with a deletion that holds `Suscripcion` and waits for `User`.
      this.prisma.$queryRaw(
        Prisma.sql`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`,
      ),
      this.prisma.session.deleteMany({ where: { userId } }),
      this.prisma.consentimiento.deleteMany({ where: { userId } }),
      this.prisma.suscripcion.deleteMany({ where: { userId } }),
      this.prisma.permisoPlan.deleteMany({ where: { userId } }),
      // ADR-011 §2: product events go with the account, in this transaction.
      this.prisma.eventoProducto.deleteMany({ where: { userId } }),
      this.prisma.transaccion.deleteMany({
        where: { account: { userId } },
      }),
      this.prisma.ingesta.deleteMany({ where: { userId } }),
      this.prisma.patronClasificacion.deleteMany({ where: { userId } }),
      this.prisma.categoria.deleteMany({ where: { userId } }),
      this.prisma.account.deleteMany({ where: { userId } }),
      this.prisma.user.deleteMany({ where: { id: userId } }),
    ]);
  }
}
