import 'dotenv/config';
import { createPrismaClient } from '../src/infrastructure/persistence/create-prisma-client';
import { loadEnv } from '../src/config/env';
import { PrismaMarcarIgnoradoRepository } from '../src/infrastructure/persistence/prisma-marcar-ignorado.repository';
import { PrismaReclasificarCategoriaRepository } from '../src/infrastructure/persistence/prisma-reclasificar-categoria.repository';
import { TransaccionNoEncontradaError } from '../src/domain/errors/transaccion-no-encontrada.error';
import { Bucket } from '../src/domain/value-objects/bucket';
import { BUCKET_IDS } from '../src/infrastructure/persistence/bucket-ids';
import { USER_ID_FIJO } from '../src/infrastructure/persistence/constants';
import { crearCatalogoParaUsuario } from './support/catalogo.fixture';
import { categoriaIdDe } from './helpers/categoria-fixture';

/**
 * Integration tests for PrismaMarcarIgnoradoRepository (MOV-04) — two-user
 * pattern, mirrors reclasificar-categoria.int-spec.ts.
 *
 * Requires a live dev DB with ALLOW_DESTRUCTIVE_DB=1. Uses a RUN_ID to
 * isolate test data and cleans up in afterAll.
 */

const RUN_ID = `ignoradoint-${Date.now()}`;

const TEST_USER_ID_A = `${USER_ID_FIJO}-${RUN_ID}`;
const TEST_USER_ID_B = `user-b-${RUN_ID}`;

describe('PrismaMarcarIgnoradoRepository (integration — real dev DB)', () => {
  const prisma = createPrismaClient(loadEnv());
  const repo = new PrismaMarcarIgnoradoRepository(prisma);
  const reclasificar = new PrismaReclasificarCategoriaRepository(prisma);

  let accountIdA: string;
  let accountIdB: string;
  let ingestaIdA: string;
  let ingestaIdB: string;

  const FECHA = new Date('2026-07-15T00:00:00.000Z');

  beforeAll(async () => {
    await prisma.$connect();

    for (const id of [TEST_USER_ID_A, TEST_USER_ID_B]) {
      await prisma.user.create({
        data: { id, nombre: `Test User ${id}` },
      });
      await crearCatalogoParaUsuario(prisma, id);
    }

    accountIdA = (
      await prisma.account.create({
        data: {
          userId: TEST_USER_ID_A,
          banco: 'BCI',
          tipoCuenta: 'Cuenta Corriente',
          numeroCuenta: `bci-a-${RUN_ID}`,
        },
      })
    ).id;
    accountIdB = (
      await prisma.account.create({
        data: {
          userId: TEST_USER_ID_B,
          banco: 'Santander',
          tipoCuenta: 'Cuenta Corriente',
          numeroCuenta: `san-b-${RUN_ID}`,
        },
      })
    ).id;

    ingestaIdA = (
      await prisma.ingesta.create({
        data: {
          userId: TEST_USER_ID_A,
          accountId: accountIdA,
          banco: 'BCI',
          nombreArchivo: `a-${RUN_ID}.xlsx`,
          estado: 'PROCESADA',
        },
      })
    ).id;
    ingestaIdB = (
      await prisma.ingesta.create({
        data: {
          userId: TEST_USER_ID_B,
          accountId: accountIdB,
          banco: 'Santander',
          nombreArchivo: `b-${RUN_ID}.xlsx`,
          estado: 'PROCESADA',
        },
      })
    ).id;
  });

  afterAll(async () => {
    await prisma.transaccion.deleteMany({
      where: { ingestaId: { in: [ingestaIdA, ingestaIdB] } },
    });
    await prisma.ingesta.deleteMany({
      where: { id: { in: [ingestaIdA, ingestaIdB] } },
    });
    await prisma.account.deleteMany({
      where: { id: { in: [accountIdA, accountIdB] } },
    });
    // Composite FK (PatronClasificacion → Categoria) is RESTRICT: clear the
    // copied catalog before the owning users.
    const userIds = [TEST_USER_ID_A, TEST_USER_ID_B];
    await prisma.patronClasificacion.deleteMany({
      where: { userId: { in: userIds } },
    });
    await prisma.categoria.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  const createTx = (accountId: string, ingestaId: string) =>
    prisma.transaccion.create({
      data: {
        accountId,
        ingestaId,
        fecha: FECHA,
        cargo: 15000n,
        abono: 0n,
        categoriaId: null,
        bucketId: BUCKET_IDS[Bucket.Deseos],
        descripcion: 'Test tx',
      },
    });

  const ignoradoDe = async (id: string) =>
    (await prisma.transaccion.findUniqueOrThrow({ where: { id } })).ignorado;

  it('a new movement starts as not ignored', async () => {
    const tx = await createTx(accountIdA, ingestaIdA);
    expect(await ignoradoDe(tx.id)).toBe(false);
  });

  it('the owner marks and then unmarks a movement', async () => {
    const tx = await createTx(accountIdA, ingestaIdA);

    const marcado = await repo.marcar(TEST_USER_ID_A, tx.id, true);
    expect(marcado.isOk()).toBe(true);
    expect(marcado.getValue()).toEqual({ id: tx.id, ignorado: true });
    expect(await ignoradoDe(tx.id)).toBe(true);

    const desmarcado = await repo.marcar(TEST_USER_ID_A, tx.id, false);
    expect(desmarcado.getValue()).toEqual({ id: tx.id, ignorado: false });
    expect(await ignoradoDe(tx.id)).toBe(false);
  });

  it('RNF-SEC-006: user B cannot mark user A’s movement, and the row does not change', async () => {
    const txA = await createTx(accountIdA, ingestaIdA);

    const result = await repo.marcar(TEST_USER_ID_B, txA.id, true);

    expect(result.isFail()).toBe(true);
    expect(result.getError()).toBeInstanceOf(TransaccionNoEncontradaError);
    expect(await ignoradoDe(txA.id)).toBe(false);
  });

  it('a movement that does not exist is the same TransaccionNoEncontradaError', async () => {
    const result = await repo.marcar(
      TEST_USER_ID_A,
      `no-existe-${RUN_ID}`,
      true,
    );
    expect(result.getError()).toBeInstanceOf(TransaccionNoEncontradaError);
  });

  it('marking leaves the category, bucket and manual classification as they were', async () => {
    const tx = await createTx(accountIdA, ingestaIdA);

    await repo.marcar(TEST_USER_ID_A, tx.id, true);

    const fila = await prisma.transaccion.findUniqueOrThrow({
      where: { id: tx.id },
    });
    expect(fila.categoriaId).toBeNull();
    expect(fila.bucketId).toBe(BUCKET_IDS[Bucket.Deseos]);
    expect(fila.clasificacionManual).toBe(false);
  });

  it('S8: reclassifying an ignored movement keeps it ignored', async () => {
    const tx = await createTx(accountIdA, ingestaIdA);
    await repo.marcar(TEST_USER_ID_A, tx.id, true);

    const categoriaId = await categoriaIdDe(prisma, {
      userId: TEST_USER_ID_A,
      bucket: Bucket.Necesidades,
      nombre: 'Supermercado',
    });
    const reclasificado = await reclasificar.reasignar(
      TEST_USER_ID_A,
      tx.id,
      categoriaId,
    );

    expect(reclasificado.isOk()).toBe(true);
    expect(await ignoradoDe(tx.id)).toBe(true);
  });
});
