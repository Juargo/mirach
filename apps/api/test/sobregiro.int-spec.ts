import 'dotenv/config';
import { createPrismaClient } from '../src/infrastructure/persistence/create-prisma-client';
import { loadEnv } from '../src/config/env';
import { PrismaIngestaRepository } from '../src/infrastructure/persistence/prisma-ingesta.repository';
import { PrismaMovimientosMesRepository } from '../src/infrastructure/persistence/prisma-movimientos-mes.repository';
import { PrismaResumenMesRepository } from '../src/infrastructure/persistence/prisma-resumen-mes.repository';
import { PrismaResumenAnualRepository } from '../src/infrastructure/persistence/prisma-resumen-anual.repository';
import { NoOpCryptoService } from '../src/infrastructure/persistence/no-op-crypto.service';
import { Transaccion } from '../src/domain/value-objects/transaccion';
import { Bucket } from '../src/domain/value-objects/bucket';
import { PeriodoMes } from '../src/domain/value-objects/periodo-mes';
import { PeriodoAnio } from '../src/domain/value-objects/periodo-anio';
import { DiaCorte } from '../src/domain/value-objects/mes-financiero';
import { USER_ID_FIJO } from '../src/infrastructure/persistence/constants';
import { crearCatalogoParaUsuario } from './support/catalogo.fixture';
import { categoriaIdDe } from './helpers/categoria-fixture';

/**
 * Rule 15 (CLA-04) against a real DB: an automatic credit from the overdraft
 * line is marked when the import is persisted and counts in no total.
 *
 * Requires a live dev DB with ALLOW_DESTRUCTIVE_DB=1. Uses a RUN_ID to
 * isolate test data and cleans up in afterAll.
 */

const RUN_ID = `sobregiroint-${Date.now()}`;
const TEST_USER_ID = `${USER_ID_FIJO}-${RUN_ID}`;

describe('Overdraft credits (rule 15, integration — real dev DB)', () => {
  const prisma = createPrismaClient(loadEnv());
  const crypto = new NoOpCryptoService();

  let accountId: string;
  let ingestaId: string;

  const tx = (descripcion: string, cargo: bigint, abono: bigint) =>
    Transaccion.crear({
      fecha: new Date('2026-03-12T00:00:00.000Z'),
      descripcion,
      cargo,
      abono,
    }).getValue();

  beforeAll(async () => {
    await prisma.$connect();
    await prisma.user.create({
      data: { id: TEST_USER_ID, nombre: `Test User ${TEST_USER_ID}` },
    });
    await crearCatalogoParaUsuario(prisma, TEST_USER_ID);
    accountId = (
      await prisma.account.create({
        data: {
          userId: TEST_USER_ID,
          banco: 'BCI',
          tipoCuenta: 'Cuenta Corriente',
          numeroCuenta: `bci-${RUN_ID}`,
        },
      })
    ).id;

    const deuda = await categoriaIdDe(prisma, {
      userId: TEST_USER_ID,
      bucket: Bucket.Necesidades,
      nombre: 'Deuda',
    });
    const resultado = await new PrismaIngestaRepository(
      prisma,
      crypto,
    ).persistirProcesada({
      userId: TEST_USER_ID,
      accountId,
      banco: 'BCI',
      nombreArchivo: `${RUN_ID}.xlsx`,
      duplicadosOmitidos: 0,
      transacciones: [
        {
          transaccion: tx('Sueldo marzo', 0n, 1_000_000n),
          bucket: Bucket.Ingreso,
          categoriaId: null,
        },
        {
          transaccion: tx('Traspaso desde Línea de Crédito', 0n, 200_000n),
          bucket: Bucket.Ingreso,
          categoriaId: null,
        },
        {
          transaccion: tx('Pago automatico sobregiro', 200_000n, 0n),
          bucket: Bucket.Necesidades,
          categoriaId: deuda,
        },
      ],
    });
    ingestaId = resultado.getValue().ingestaId;
  });

  afterAll(async () => {
    await prisma.transaccion.deleteMany({ where: { ingestaId } });
    await prisma.ingesta.deleteMany({ where: { id: ingestaId } });
    await prisma.account.deleteMany({ where: { id: accountId } });
    await prisma.patronClasificacion.deleteMany({
      where: { userId: TEST_USER_ID },
    });
    await prisma.categoria.deleteMany({ where: { userId: TEST_USER_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });
    await prisma.$disconnect();
  });

  it('S3: only the overdraft credit is stored with sobregiro = true', async () => {
    const filas = await prisma.transaccion.findMany({
      where: { ingestaId },
      select: { descripcion: true, sobregiro: true },
      orderBy: { descripcion: 'asc' },
    });

    expect(filas.map((f) => [f.descripcion, f.sobregiro])).toEqual([
      ['Pago automatico sobregiro', false],
      ['Sueldo marzo', false],
      ['Traspaso desde Línea de Crédito', true],
    ]);
  });

  it('S4: the monthly sums leave the overdraft credit out of income; its payment stays a debt', async () => {
    const filas = await new PrismaResumenMesRepository(prisma).sumarPorBucket(
      TEST_USER_ID,
      PeriodoMes.crear('2026-03').getValue(),
    );
    const de = (bucket: Bucket) => filas.find((f) => f.bucket === bucket)!;

    expect(de(Bucket.Ingreso).totalAbono).toBe(1_000_000n);
    expect(de(Bucket.Necesidades).totalCargo).toBe(200_000n);
  });

  it('S4: the annual sums leave the overdraft credit out of income', async () => {
    const filas = await new PrismaResumenAnualRepository(
      prisma,
    ).sumarPorBucketAnual(
      TEST_USER_ID,
      PeriodoAnio.crear(2026).getValue(),
      DiaCorte.CALENDARIO,
    );
    const marzo = filas.find(
      (f) => f.mes === '2026-03' && f.bucket === Bucket.Ingreso,
    )!;

    expect(marzo.totalAbono).toBe(1_000_000n);
  });

  it('S5: the movement list returns the overdraft credit flagged', async () => {
    const filas = await new PrismaMovimientosMesRepository(
      prisma,
      crypto,
    ).findTodos(TEST_USER_ID);

    expect(
      filas
        .map((f) => [f.descripcion, f.sobregiro] as const)
        .sort(([a], [b]) => a.localeCompare(b)),
    ).toEqual([
      ['Pago automatico sobregiro', false],
      ['Sueldo marzo', false],
      ['Traspaso desde Línea de Crédito', true],
    ]);
  });
});
