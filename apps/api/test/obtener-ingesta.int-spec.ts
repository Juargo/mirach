import 'dotenv/config';
import { createPrismaClient } from '../src/infrastructure/persistence/create-prisma-client';
import { loadEnv } from '../src/config/env';
import { PrismaListarIngestasReader } from '../src/infrastructure/persistence/prisma-listar-ingestas.reader';
import { PrismaMovimientosMesRepository } from '../src/infrastructure/persistence/prisma-movimientos-mes.repository';
import { AesGcmCryptoService } from '../src/infrastructure/persistence/aes-gcm-crypto.service';
import { ObtenerIngestaUseCase } from '../src/application/use-cases/obtener-ingesta.use-case';
import { IngestaNoEncontradaError } from '../src/domain/errors/ingesta-no-encontrada.error';
import { NoOpLogger } from './support/logger.double';
import { buildTestEnv } from './support/env.fixture';

/**
 * Integration test for `GET /api/ingestas/{id}` (#143, screen 46): the
 * use case over the real Prisma readers. Two users (RNF-SEC-006): user A
 * never reads user B's import, and gets only the movements of the import
 * asked for, decrypted, with exact totals.
 *
 * Requires a live Postgres with ALLOW_DESTRUCTIVE_DB=1 — run via
 * `pnpm api test:integration`. Excluded from `pnpm api test`.
 */

const RUN_ID = `obteneringint-${Date.now()}`;
const USER_A = `user-a-${RUN_ID}`;
const USER_B = `user-b-${RUN_ID}`;

describe('ObtenerIngestaUseCase (#143, integration — real DB)', () => {
  const prisma = createPrismaClient(loadEnv());
  const crypto = new AesGcmCryptoService(
    Buffer.from(buildTestEnv().ENCRYPTION_KEY, 'base64'),
  );
  const useCase = new ObtenerIngestaUseCase(
    new PrismaListarIngestasReader(prisma),
    new PrismaMovimientosMesRepository(prisma, crypto),
    new NoOpLogger(),
  );

  let accountIdA: string;
  let accountIdB: string;
  let ingestaA: string;
  let otraIngestaA: string;
  let fallidaA: string;
  let ingestaB: string;

  beforeAll(async () => {
    await prisma.$connect();
    await prisma.user.create({ data: { id: USER_A, nombre: `A ${RUN_ID}` } });
    await prisma.user.create({ data: { id: USER_B, nombre: `B ${RUN_ID}` } });

    const cuenta = (userId: string, banco: string) =>
      prisma.account.create({
        data: {
          userId,
          banco,
          tipoCuenta: 'Cuenta Corriente',
          numeroCuenta: crypto.encrypt(`${banco}-${userId}`),
        },
      });
    accountIdA = (await cuenta(USER_A, 'BCI')).id;
    accountIdB = (await cuenta(USER_B, 'Santander')).id;

    const ingesta = (
      userId: string,
      accountId: string,
      nombreArchivo: string,
    ) =>
      prisma.ingesta.create({
        data: {
          userId,
          accountId,
          banco: userId === USER_A ? 'BCI' : 'Santander',
          nombreArchivo,
          estado: 'PROCESADA',
          totalTransacciones: 2,
        },
      });
    ingestaA = (await ingesta(USER_A, accountIdA, 'a.xlsx')).id;
    otraIngestaA = (await ingesta(USER_A, accountIdA, 'a2.xlsx')).id;
    ingestaB = (await ingesta(USER_B, accountIdB, 'b.xlsx')).id;
    fallidaA = (
      await prisma.ingesta.create({
        data: {
          userId: USER_A,
          accountId: null,
          banco: null,
          nombreArchivo: 'mala.pdf',
          estado: 'FALLIDA',
          motivoFallo: 'Banco no reconocido',
        },
      })
    ).id;

    const tx = (
      accountId: string,
      ingestaId: string,
      fecha: string,
      descripcion: string,
      cargo: bigint,
      abono: bigint,
    ) =>
      prisma.transaccion.create({
        data: {
          accountId,
          ingestaId,
          fecha: new Date(fecha),
          descripcion: crypto.encrypt(descripcion),
          cargo,
          abono,
        },
      });
    await tx(
      accountIdA,
      ingestaA,
      '2026-11-28T00:00:00.000Z',
      'Arriendo',
      9_007_199_254_740_993n,
      0n,
    );
    await tx(
      accountIdA,
      ingestaA,
      '2026-11-03T00:00:00.000Z',
      'Sueldo',
      0n,
      1_250_000n,
    );
    await tx(
      accountIdA,
      otraIngestaA,
      '2026-10-01T00:00:00.000Z',
      'Otra cartola',
      5_000n,
      0n,
    );
    await tx(
      accountIdB,
      ingestaB,
      '2026-11-05T00:00:00.000Z',
      'De B',
      7_000n,
      0n,
    );
  });

  afterAll(async () => {
    await prisma.transaccion.deleteMany({
      where: { accountId: { in: [accountIdA, accountIdB] } },
    });
    await prisma.ingesta.deleteMany({
      where: { userId: { in: [USER_A, USER_B] } },
    });
    await prisma.account.deleteMany({
      where: { id: { in: [accountIdA, accountIdB] } },
    });
    await prisma.user.deleteMany({ where: { id: { in: [USER_A, USER_B] } } });
    await prisma.$disconnect();
  });

  it('returns only the movements of the import asked for, decrypted, oldest first, with exact totals', async () => {
    const result = await useCase.execute({
      userId: USER_A,
      ingestaId: ingestaA,
    });

    const detalle = result.getValue();
    expect(detalle.ingesta).toMatchObject({
      id: ingestaA,
      banco: 'BCI',
      nombreArchivo: 'a.xlsx',
      estado: 'PROCESADA',
    });
    expect(detalle.transacciones.map((t) => t.descripcion)).toEqual([
      'Sueldo',
      'Arriendo',
    ]);
    expect(detalle.transacciones[0].numeroCuenta).toBe(`BCI-${USER_A}`);
    expect(detalle.resumen).toEqual({
      desde: new Date('2026-11-03T00:00:00.000Z'),
      hasta: new Date('2026-11-28T00:00:00.000Z'),
      totalCargos: 9_007_199_254_740_993n,
      totalAbonos: 1_250_000n,
    });
  });

  it("RNF-SEC-006: user A asking for user B's import gets IngestaNoEncontradaError, and none of B's data", async () => {
    const result = await useCase.execute({
      userId: USER_A,
      ingestaId: ingestaB,
    });

    expect(result.isFail()).toBe(true);
    expect(result.getError()).toBeInstanceOf(IngestaNoEncontradaError);
  });

  it('RNF-SEC-006: the movement reader never returns movements of another user, even with their import id', async () => {
    const movimientos = new PrismaMovimientosMesRepository(prisma, crypto);

    expect(await movimientos.findPorIngesta(USER_A, ingestaB)).toEqual([]);
  });

  it('an unknown id is IngestaNoEncontradaError, like an import of another user', async () => {
    const result = await useCase.execute({
      userId: USER_A,
      ingestaId: `no-existe-${RUN_ID}`,
    });

    expect(result.getError()).toBeInstanceOf(IngestaNoEncontradaError);
  });

  it('a FALLIDA import of the user answers with its reason and no movements', async () => {
    const result = await useCase.execute({
      userId: USER_A,
      ingestaId: fallidaA,
    });

    expect(result.getValue()).toEqual({
      ingesta: expect.objectContaining({
        id: fallidaA,
        estado: 'FALLIDA',
        banco: null,
        motivoFallo: 'Banco no reconocido',
        totalTransacciones: 0,
      }),
      resumen: { desde: null, hasta: null, totalCargos: 0n, totalAbonos: 0n },
      transacciones: [],
    });
  });
});
