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
import { PrismaResumenMesRepository } from '../src/infrastructure/persistence/prisma-resumen-mes.repository';
import { PrismaResumenAnualRepository } from '../src/infrastructure/persistence/prisma-resumen-anual.repository';
import { PrismaLecturaMesRepository } from '../src/infrastructure/persistence/prisma-lectura-mes.repository';
import { PrismaUltimoPeriodoConDatosReader } from '../src/infrastructure/persistence/prisma-ultimo-periodo-con-datos.repository';
import { PeriodoMes } from '../src/domain/value-objects/periodo-mes';
import { PeriodoAnio } from '../src/domain/value-objects/periodo-anio';
import { DiaCorte } from '../src/domain/value-objects/mes-financiero';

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

  describe('read paths leave ignored movements out of every total (S4, S5, S7)', () => {
    // March 2026: no other test in this file writes that month.
    const MARZO = new Date('2026-03-15T00:00:00.000Z');

    const crearFila = (data: {
      cargo: bigint;
      abono: bigint;
      bucket: Bucket | null;
      ignorado: boolean;
      fecha?: Date;
    }) =>
      prisma.transaccion.create({
        data: {
          accountId: accountIdA,
          ingestaId: ingestaIdA,
          fecha: data.fecha ?? MARZO,
          cargo: data.cargo,
          abono: data.abono,
          categoriaId: null,
          bucketId: data.bucket === null ? null : BUCKET_IDS[data.bucket],
          descripcion: 'Test tx',
          ignorado: data.ignorado,
        },
      });

    beforeAll(async () => {
      await crearFila({
        cargo: 100000n,
        abono: 0n,
        bucket: Bucket.Necesidades,
        ignorado: false,
      });
      await crearFila({
        cargo: 400000n,
        abono: 0n,
        bucket: Bucket.Necesidades,
        ignorado: true,
      });
      await crearFila({
        cargo: 0n,
        abono: 1000000n,
        bucket: Bucket.Ingreso,
        ignorado: false,
      });
      await crearFila({
        cargo: 0n,
        abono: 300000n,
        bucket: Bucket.Ingreso,
        ignorado: true,
      });
      // Two movements left to classify; one of them is ignored.
      await crearFila({
        cargo: 5000n,
        abono: 0n,
        bucket: null,
        ignorado: false,
      });
      await crearFila({
        cargo: 7000n,
        abono: 0n,
        bucket: null,
        ignorado: true,
      });
    });

    it('S4/S5: the monthly sums skip ignored spending and ignored income', async () => {
      const filas = await new PrismaResumenMesRepository(prisma).sumarPorBucket(
        TEST_USER_ID_A,
        PeriodoMes.crear('2026-03').getValue(),
      );
      const de = (bucket: Bucket) => filas.find((f) => f.bucket === bucket)!;

      expect(de(Bucket.Necesidades).totalCargo).toBe(100000n);
      expect(de(Bucket.Necesidades).cantidadCargos).toBe(1);
      expect(de(Bucket.Ingreso).totalAbono).toBe(1000000n);
      // The unclassified rows fold into Deseos; only the 5000 one counts.
      expect(de(Bucket.Deseos).totalCargo).toBe(5000n);
    });

    it('S4: the annual sums skip ignored movements', async () => {
      const filas = await new PrismaResumenAnualRepository(
        prisma,
      ).sumarPorBucketAnual(
        TEST_USER_ID_A,
        PeriodoAnio.crear(2026).getValue(),
        DiaCorte.CALENDARIO,
      );
      const marzo = (bucket: Bucket) =>
        filas.find((f) => f.mes === '2026-03' && f.bucket === bucket)!;

      expect(marzo(Bucket.Necesidades).totalCargo).toBe(100000n);
      expect(marzo(Bucket.Ingreso).totalAbono).toBe(1000000n);
      expect(marzo(Bucket.Deseos).totalCargo).toBe(5000n);
    });

    it('S4: an ignored movement is not counted as left to classify', async () => {
      const lectura = await new PrismaLecturaMesRepository(prisma).leer(
        TEST_USER_ID_A,
        PeriodoMes.crear('2026-03').getValue(),
      );

      expect(lectura.cantidadDesconocido).toBe(1);
      expect(lectura.totalDesconocidoGustos).toBe(5000n);
    });

    it('S7: a month whose only movements are ignored still has data', async () => {
      await crearFila({
        cargo: 9000n,
        abono: 0n,
        bucket: Bucket.Deseos,
        ignorado: true,
        fecha: new Date('2026-11-10T00:00:00.000Z'),
      });

      const ultimo = await new PrismaUltimoPeriodoConDatosReader(
        prisma,
      ).ultimoPeriodoConDatos(TEST_USER_ID_A, DiaCorte.CALENDARIO);

      expect(ultimo?.valor).toBe('2026-11');
    });
  });
});
