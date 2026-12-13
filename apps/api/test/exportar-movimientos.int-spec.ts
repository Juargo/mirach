import 'dotenv/config';
import { createPrismaClient } from '../src/infrastructure/persistence/create-prisma-client';
import { loadEnv } from '../src/config/env';
import { PrismaMovimientosMesRepository } from '../src/infrastructure/persistence/prisma-movimientos-mes.repository';
import { AesGcmCryptoService } from '../src/infrastructure/persistence/aes-gcm-crypto.service';
import { USER_ID_FIJO } from '../src/infrastructure/persistence/constants';
import { Bucket } from '../src/domain/value-objects/bucket';
import { BUCKET_IDS } from '../src/infrastructure/persistence/bucket-ids';
import { aCsvMovimientos } from '../src/infrastructure/http/csv/movimientos-csv';
import { buildTestEnv } from './support/env.fixture';
import { crearCatalogoParaUsuario } from './support/catalogo.fixture';
import { categoriaIdDe } from './helpers/categoria-fixture';

/**
 * Integration tests for the export read (PRI-04, #327): every movement of one
 * user, across months (no period, no plan window), isolated by `userId` in the
 * query and decrypted. Two-user pattern, same seeding as
 * movimientos-mes.int-spec.ts. Requires a live dev DB with
 * ALLOW_DESTRUCTIVE_DB=1; uses a RUN_ID and cleans up in afterAll.
 */

const RUN_ID = `exportarint-${Date.now()}`;
const TEST_USER_ID_A = `${USER_ID_FIJO}-${RUN_ID}`;
const TEST_USER_ID_B = `user-b-${RUN_ID}`;
const TEST_USER_ID_C = `user-c-${RUN_ID}`; // no movements

describe('PrismaMovimientosMesRepository.findTodos (integration — real dev DB)', () => {
  const prisma = createPrismaClient(loadEnv());
  const crypto = new AesGcmCryptoService(
    Buffer.from(buildTestEnv().ENCRYPTION_KEY, 'base64'),
  );
  const repo = new PrismaMovimientosMesRepository(prisma, crypto);

  let accountIdA: string;
  let accountIdB: string;
  let ingestaIdA: string;
  let ingestaIdB: string;
  const userIds = [TEST_USER_ID_A, TEST_USER_ID_B, TEST_USER_ID_C];

  const createTx = async (
    userId: string,
    accountId: string,
    ingestaId: string,
    fecha: string,
    cargo: bigint,
    abono: bigint,
    descripcion: string,
    extra: { ignorado?: boolean; bucket?: Bucket; categoria?: string } = {},
  ) => {
    const bucket = extra.bucket ?? Bucket.Necesidades;
    return prisma.transaccion.create({
      data: {
        accountId,
        ingestaId,
        fecha: new Date(`${fecha}T00:00:00.000Z`),
        cargo,
        abono,
        descripcion: crypto.encrypt(descripcion),
        ignorado: extra.ignorado ?? false,
        bucketId: BUCKET_IDS[bucket],
        categoriaId: extra.categoria
          ? await categoriaIdDe(prisma, {
              userId,
              bucket,
              nombre: extra.categoria,
            })
          : null,
      },
    });
  };

  beforeAll(async () => {
    await prisma.$connect();
    for (const id of userIds) {
      await prisma.user.create({ data: { id, nombre: `Test User ${id}` } });
    }
    await crearCatalogoParaUsuario(prisma, TEST_USER_ID_A);
    await crearCatalogoParaUsuario(prisma, TEST_USER_ID_B);

    accountIdA = (
      await prisma.account.create({
        data: {
          userId: TEST_USER_ID_A,
          banco: 'BCI',
          tipoCuenta: 'Cuenta Corriente',
          numeroCuenta: crypto.encrypt(`bci-a-${RUN_ID}`),
        },
      })
    ).id;
    accountIdB = (
      await prisma.account.create({
        data: {
          userId: TEST_USER_ID_B,
          banco: 'Santander',
          tipoCuenta: 'Cuenta Corriente',
          numeroCuenta: crypto.encrypt(`san-b-${RUN_ID}`),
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

    // User A: one movement years back (outside any free-plan window), one
    // ignored income in 2026, inserted out of date order.
    await createTx(
      TEST_USER_ID_A,
      accountIdA,
      ingestaIdA,
      '2026-07-15',
      0n,
      1850000n,
      'Sueldo julio',
      {
        ignorado: true,
        bucket: Bucket.Ingreso,
      },
    );
    await createTx(
      TEST_USER_ID_A,
      accountIdA,
      ingestaIdA,
      '2020-01-10',
      45990n,
      0n,
      '=Compra "antigua"; feria',
      {
        categoria: 'Supermercado',
      },
    );
    // User B: a movement that must never reach A's export.
    await createTx(
      TEST_USER_ID_B,
      accountIdB,
      ingestaIdB,
      '2026-07-01',
      12000n,
      0n,
      `Secreto de B ${RUN_ID}`,
    );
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
    await prisma.patronClasificacion.deleteMany({
      where: { userId: { in: userIds } },
    });
    await prisma.categoria.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it('returns every movement of the user across months, ordered by date', async () => {
    const filas = await repo.findTodos(TEST_USER_ID_A);

    expect(filas.map((f) => f.fecha.toISOString().slice(0, 10))).toEqual([
      '2020-01-10',
      '2026-07-15',
    ]);
  });

  it('decrypts the description and keeps the flags and the category', async () => {
    const [antigua, sueldo] = await repo.findTodos(TEST_USER_ID_A);

    expect(antigua.descripcion).toBe('=Compra "antigua"; feria');
    expect(antigua.cargo).toBe(45990n);
    expect(antigua.categoria?.nombre).toBe('Supermercado');
    expect(antigua.banco).toBe('BCI');
    expect(sueldo.ignorado).toBe(true);
    expect(sueldo.bucket).toBe(Bucket.Ingreso);
  });

  it("never returns another user's movements", async () => {
    const deA = await repo.findTodos(TEST_USER_ID_A);
    const deB = await repo.findTodos(TEST_USER_ID_B);

    expect(deA.some((f) => f.descripcion.includes('Secreto de B'))).toBe(false);
    expect(deB).toHaveLength(1);
    expect(deB[0].descripcion).toBe(`Secreto de B ${RUN_ID}`);
  });

  it('returns nothing for a user without movements', async () => {
    expect(await repo.findTodos(TEST_USER_ID_C)).toEqual([]);
  });

  it('turns the rows into the CSV the user downloads, with no ciphertext nor account number', async () => {
    const csv = aCsvMovimientos(await repo.findTodos(TEST_USER_ID_A));

    expect(csv).toBe(
      '﻿Fecha;Descripción;Monto;Bloque;Categoría;Origen;Ignorado;Sobregiro;Traspaso\r\n' +
        `2020-01-10;"'=Compra ""antigua""; feria";-45990;Necesidades;Supermercado;BCI;No;No;No\r\n` +
        '2026-07-15;Sueldo julio;1850000;Ingreso;;BCI;Sí;No;No\r\n',
    );
    expect(csv).not.toContain(`bci-a-${RUN_ID}`);
  });
});
