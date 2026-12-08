/**
 * lectura-mes.int-spec.ts — issue #326.
 *
 * The month reading against a real DB: the date of the last movement, what
 * sits in "Desconocido", and isolation (RNF-SEC-006): one user never reads
 * another user's figures.
 *
 * Requires a real DB. Run via
 * `ALLOW_DESTRUCTIVE_DB=1 pnpm api test:integration -- lectura-mes`.
 */
import 'dotenv/config';
import type { PrismaClient } from '@prisma/client';
import { createPrismaClient } from '../src/infrastructure/persistence/create-prisma-client';
import { loadEnv } from '../src/config/env';
import { AesGcmCryptoService } from '../src/infrastructure/persistence/aes-gcm-crypto.service';
import { BUCKET_IDS } from '../src/infrastructure/persistence/bucket-ids';
import { PrismaLecturaMesRepository } from '../src/infrastructure/persistence/prisma-lectura-mes.repository';
import { PrismaResumenMesRepository } from '../src/infrastructure/persistence/prisma-resumen-mes.repository';
import { PrismaUltimoPeriodoConDatosReader } from '../src/infrastructure/persistence/prisma-ultimo-periodo-con-datos.repository';
import { PrismaPerfilPresupuestoRepository } from '../src/infrastructure/persistence/prisma-perfil-presupuesto.repository';
import { CalcularResumenMesUseCase } from '../src/application/use-cases/calcular-resumen-mes.use-case';
import { ObtenerLecturaMesUseCase } from '../src/application/use-cases/obtener-lectura-mes.use-case';
import { Bucket } from '../src/domain/value-objects/bucket';
import { PeriodoMes } from '../src/domain/value-objects/periodo-mes';
import { NoOpLogger } from './support/logger.double';

const ALLOW = process.env.ALLOW_DESTRUCTIVE_DB === '1';
const RUN_ID = `lectura-mes-int-${Date.now()}`;
const USER_A = `a-${RUN_ID}`;
const USER_B = `b-${RUN_ID}`;
const USER_VACIO = `c-${RUN_ID}`;
const USERS = [USER_A, USER_B, USER_VACIO];

const octubre = PeriodoMes.crear('2026-10').getValue();
const dia = (iso: string) => new Date(`${iso}T12:00:00.000Z`);

type Fila = {
  bucket: Bucket | null;
  cargo?: bigint;
  abono?: bigint;
  fecha: string;
  /** Block whose internal "Desconocido" category holds the row. */
  desconocidoDe?: Bucket;
};

describe('month reading (#326)', () => {
  let prisma: PrismaClient;
  let crypto: AesGcmCryptoService;

  async function seed(userId: string, filas: Fila[]) {
    await prisma.user.create({ data: { id: userId, nombre: `Int ${userId}` } });
    const accountId = `${userId}-acc`;
    await prisma.account.create({
      data: {
        id: accountId,
        userId,
        banco: 'TestBank',
        tipoCuenta: 'CuentaCorriente',
        numeroCuenta: crypto.encrypt(`ACC-${userId}`),
      },
    });
    const ingestaId = `${userId}-ing`;
    await prisma.ingesta.create({
      data: {
        id: ingestaId,
        userId,
        accountId,
        banco: 'TestBank',
        nombreArchivo: 'test.xlsx',
        estado: 'PROCESADA',
      },
    });
    const desconocido = new Map<Bucket, string>();
    for (const bucket of [Bucket.Necesidades, Bucket.Deseos]) {
      const categoria = await prisma.categoria.create({
        data: {
          userId,
          nombre: 'Desconocido',
          bucketId: BUCKET_IDS[bucket],
          esInterna: true,
        },
      });
      desconocido.set(bucket, categoria.id);
    }
    for (const fila of filas) {
      await prisma.transaccion.create({
        data: {
          accountId,
          ingestaId,
          bucketId: fila.bucket === null ? null : BUCKET_IDS[fila.bucket],
          categoriaId:
            fila.desconocidoDe === undefined
              ? undefined
              : desconocido.get(fila.desconocidoDe),
          cargo: fila.cargo ?? 0n,
          abono: fila.abono ?? 0n,
          fecha: dia(fila.fecha),
          descripcion: crypto.encrypt('Int lectura mes'),
        },
      });
    }
  }

  beforeAll(async () => {
    if (!ALLOW) return;
    const env = loadEnv();
    crypto = new AesGcmCryptoService(Buffer.from(env.ENCRYPTION_KEY, 'base64'));
    prisma = createPrismaClient(env);
    await prisma.$connect();
    await seed(USER_A, [
      { bucket: Bucket.Ingreso, abono: 1_000_000n, fecha: '2026-10-01' },
      { bucket: Bucket.Necesidades, cargo: 490_000n, fecha: '2026-10-05' },
      {
        bucket: Bucket.Necesidades,
        cargo: 10_000n,
        fecha: '2026-10-06',
        desconocidoDe: Bucket.Necesidades,
      },
      { bucket: Bucket.Deseos, cargo: 300_000n, fecha: '2026-10-10' },
      {
        bucket: Bucket.Deseos,
        cargo: 30_000n,
        fecha: '2026-10-12',
        desconocidoDe: Bucket.Deseos,
      },
      // Neither block nor category: read as the "Desconocido" of Gustos.
      { bucket: null, cargo: 20_000n, fecha: '2026-10-18' },
      { bucket: Bucket.Ahorro, cargo: 200_000n, fecha: '2026-10-15' },
      // Outside October: never counted.
      {
        bucket: Bucket.Deseos,
        cargo: 999_000n,
        fecha: '2026-11-02',
        desconocidoDe: Bucket.Deseos,
      },
    ]);
    await seed(USER_B, [
      { bucket: Bucket.Ingreso, abono: 500_000n, fecha: '2026-10-02' },
      {
        bucket: Bucket.Deseos,
        cargo: 400_000n,
        fecha: '2026-10-28',
        desconocidoDe: Bucket.Deseos,
      },
    ]);
    await seed(USER_VACIO, []);
  });

  afterAll(async () => {
    if (!ALLOW) return;
    await prisma.transaccion.deleteMany({
      where: { account: { userId: { in: USERS } } },
    });
    await prisma.categoria.deleteMany({ where: { userId: { in: USERS } } });
    await prisma.ingesta.deleteMany({ where: { userId: { in: USERS } } });
    await prisma.account.deleteMany({ where: { userId: { in: USERS } } });
    await prisma.user.deleteMany({ where: { id: { in: USERS } } });
    await prisma.$disconnect();
  });

  it('reads the last movement date and what sits in Desconocido for the period', async () => {
    if (!ALLOW) return;
    const datos = await new PrismaLecturaMesRepository(prisma).leer(
      USER_A,
      octubre,
    );

    expect(datos.fechaUltimoMovimiento).toEqual(dia('2026-10-18'));
    // Desconocido of Necesidades, of Gustos, and the row without block.
    expect(datos.cantidadDesconocido).toBe(3);
    // Only what counts as Gustos: 30.000 + 20.000.
    expect(datos.totalDesconocidoGustos).toBe(50_000n);
  });

  it('never reads the figures of another user', async () => {
    if (!ALLOW) return;
    const repo = new PrismaLecturaMesRepository(prisma);

    const b = await repo.leer(USER_B, octubre);
    expect(b.fechaUltimoMovimiento).toEqual(dia('2026-10-28'));
    expect(b.cantidadDesconocido).toBe(1);
    expect(b.totalDesconocidoGustos).toBe(400_000n);

    const vacio = await repo.leer(USER_VACIO, octubre);
    expect(vacio).toEqual({
      fechaUltimoMovimiento: null,
      cantidadDesconocido: 0,
      totalDesconocidoGustos: 0n,
    });
  });

  it('words the phrase of the month from the stored movements', async () => {
    if (!ALLOW) return;
    const useCase = new ObtenerLecturaMesUseCase(
      new CalcularResumenMesUseCase(
        new PrismaResumenMesRepository(prisma),
        new PrismaUltimoPeriodoConDatosReader(prisma),
        new NoOpLogger(),
        new PrismaPerfilPresupuestoRepository(prisma),
      ),
      new PrismaLecturaMesRepository(prisma),
    );

    const result = await useCase.execute({
      userId: USER_A,
      periodo: '2026-10',
    });

    expect(result.isOk()).toBe(true);
    const { lectura, datosHasta, cantidadDesconocido } = result.getValue();
    // Gustos: 300.000 + 30.000 + 20.000 = 350.000, goal 300.000.
    expect(lectura.frase?.texto).toBe(
      'Gastaste $50.000 más de lo que te propusiste en gustos. $50.000 son movimientos sin clasificar.',
    );
    expect(lectura.sinGastar).toBe(0n);
    expect(datosHasta).toEqual(dia('2026-10-18'));
    expect(cantidadDesconocido).toBe(3);
  });
});
