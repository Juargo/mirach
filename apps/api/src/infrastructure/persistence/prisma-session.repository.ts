import type { PrismaClient } from '@prisma/client';
import {
  ISessionRepository,
  SesionPersistida,
} from '../../application/ports/session-repository.port';
import { IRenovadorSesion } from '../../application/ports/renovador-sesion.port';
import { IRevocadorSesiones } from '../../application/ports/revocador-sesiones.port';

/**
 * PrismaSessionRepository — implementación de `ISessionRepository`.
 *
 * `revocarPorTokenHash` usa `deleteMany` (no `delete`) a propósito: `delete`
 * lanza si la fila no existe (P2025), lo que rompería la idempotencia exigida
 * por `LogoutUseCase` (AUTH-07 — revocar dos veces, o un hash inexistente,
 * nunca debe fallar).
 *
 * Depende de `PrismaClient` (la base), no de `PrismaService` (el artefacto Nest
 * con lifecycle hooks): así el composition root de Express (ADR-028) puede
 * pasarle un cliente plano, y el wiring Nest actual sigue válido porque
 * `PrismaService extends PrismaClient`.
 */
export class PrismaSessionRepository
  implements ISessionRepository, IRenovadorSesion, IRevocadorSesiones
{
  constructor(private readonly prisma: PrismaClient) {}

  async crear(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.prisma.session.create({
      data: {
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      },
    });
  }

  async buscarPorTokenHash(
    tokenHash: string,
  ): Promise<SesionPersistida | null> {
    const sesion = await this.prisma.session.findUnique({
      where: { tokenHash },
      select: {
        userId: true,
        expiresAt: true,
        creadoEn: true,
        user: {
          select: { appleSub: true, googleSub: true, passwordHash: true },
        },
      },
    });

    if (sesion === null) {
      return null;
    }

    // Cuenta anónima (ADR-013): estado derivado, sin credencial alguna.
    const { appleSub, googleSub, passwordHash } = sesion.user;

    return {
      userId: sesion.userId,
      expiresAt: sesion.expiresAt,
      creadoEn: sesion.creadoEn,
      anonima: appleSub === null && googleSub === null && passwordHash === null,
    };
  }

  async renovar(tokenHash: string, expiresAt: Date): Promise<void> {
    await this.prisma.session.updateMany({
      where: { tokenHash },
      data: { expiresAt },
    });
  }

  async revocarPorTokenHash(tokenHash: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { tokenHash } });
  }

  /**
   * PERF040-06. El `not` es el punto entero: revoca todas las sesiones del
   * usuario MENOS la del llamador. `deleteMany` — idempotente, 0 filas
   * borradas es éxito (mismo idioma que `revocarPorTokenHash`).
   */
  async revocarOtrasPorUserId(
    userId: string,
    tokenHashActual: string,
  ): Promise<void> {
    await this.prisma.session.deleteMany({
      where: { userId, tokenHash: { not: tokenHashActual } },
    });
  }

  /** AUTH-06. Every session of the user, the caller's included. */
  async revocarTodasPorUserId(userId: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { userId } });
  }
}
