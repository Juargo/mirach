import 'dotenv/config';
import { createPrismaClient } from '../src/infrastructure/persistence/create-prisma-client';
import { loadEnv } from '../src/config/env';
import { NoOpCryptoService } from '../src/infrastructure/persistence/no-op-crypto.service';
import { PrismaMovimientosMesRepository } from '../src/infrastructure/persistence/prisma-movimientos-mes.repository';
import { PrismaResumenMesRepository } from '../src/infrastructure/persistence/prisma-resumen-mes.repository';
import { PrismaResumenAnualRepository } from '../src/infrastructure/persistence/prisma-resumen-anual.repository';
import { PrismaDetalleBucketRepository } from '../src/infrastructure/persistence/prisma-detalle-bucket.repository';
import { PrismaPerfilPresupuestoRepository } from '../src/infrastructure/persistence/prisma-perfil-presupuesto.repository';
import { PrismaUltimoPeriodoConDatosReader } from '../src/infrastructure/persistence/prisma-ultimo-periodo-con-datos.repository';
import {
  PrismaTraspasoSugeridosReader,
  PrismaTraspasoWriter,
} from '../src/infrastructure/persistence/prisma-traspaso.repository';
import { BUCKET_IDS } from '../src/infrastructure/persistence/bucket-ids';
import { SugerirTraspasosUseCase } from '../src/application/use-cases/sugerir-traspasos.use-case';
import { ConfirmarTraspasoUseCase } from '../src/application/use-cases/confirmar-traspaso.use-case';
import { DeshacerTraspasoUseCase } from '../src/application/use-cases/deshacer-traspaso.use-case';
import { DescartarTraspasoUseCase } from '../src/application/use-cases/descartar-traspaso.use-case';
import { TransaccionNoEncontradaError } from '../src/domain/errors/transaccion-no-encontrada.error';
import { TraspasoYaConfirmadoError } from '../src/domain/errors/traspaso-ya-confirmado.error';
import { TraspasoInvalidoError } from '../src/domain/errors/traspaso-invalido.error';
import { TraspasoNoEncontradoError } from '../src/domain/errors/traspaso-no-encontrado.error';
import { Bucket } from '../src/domain/value-objects/bucket';
import { PeriodoMes } from '../src/domain/value-objects/periodo-mes';
import { PeriodoAnio } from '../src/domain/value-objects/periodo-anio';
import { DiaCorte } from '../src/domain/value-objects/mes-financiero';
import { USER_ID_FIJO } from '../src/infrastructure/persistence/constants';

/**
 * Rule 4 against a real DB: a charge and a credit of the same amount in two
 * accounts of one user are suggested, confirmed by the user, and then count in
 * no total. Includes the multi-tenant proof: user B can neither see, confirm,
 * undo nor discard user A's movements.
 *
 * Requires a live dev DB with ALLOW_DESTRUCTIVE_DB=1. Uses a RUN_ID to
 * isolate test data and cleans up in afterAll.
 */

const RUN_ID = `traspasoint-${Date.now()}`;
const USER_A = `${USER_ID_FIJO}-${RUN_ID}-a`;
const USER_B = `${USER_ID_FIJO}-${RUN_ID}-b`;
const PERIODO = '2026-03';

describe('Own-account transfers (rule 4, integration — real dev DB)', () => {
  const prisma = createPrismaClient(loadEnv());
  const crypto = new NoOpCryptoService();
  const writer = new PrismaTraspasoWriter(prisma);
  const sugerir = new SugerirTraspasosUseCase(
    new PrismaTraspasoSugeridosReader(prisma, crypto),
    new PrismaUltimoPeriodoConDatosReader(prisma),
    new PrismaPerfilPresupuestoRepository(prisma),
  );
  const confirmar = new ConfirmarTraspasoUseCase(writer);
  const deshacer = new DeshacerTraspasoUseCase(writer);
  const descartar = new DescartarTraspasoUseCase(writer);

  const cuentas: string[] = [];
  let cuentaBci: string;
  let cuentaSantander: string;
  let cuentaDeB: string;
  let cargoId: string;
  let abonoId: string;
  let sueldoId: string;

  async function crearCuenta(userId: string, banco: string): Promise<string> {
    const { id } = await prisma.account.create({
      data: {
        userId,
        banco,
        tipoCuenta: 'Cuenta Corriente',
        numeroCuenta: `${banco}-${userId}`,
      },
    });
    cuentas.push(id);
    return id;
  }

  async function crearMovimiento(
    accountId: string,
    descripcion: string,
    dia: number,
    cargo: bigint,
    abono: bigint,
    bucket: Bucket,
  ): Promise<string> {
    const { id } = await prisma.transaccion.create({
      data: {
        accountId,
        fecha: new Date(Date.UTC(2026, 2, dia)),
        descripcion,
        cargo,
        abono,
        bucketId: BUCKET_IDS[bucket],
        origen: 'Manual',
      },
    });
    return id;
  }

  let abonoDeBId: string;

  beforeAll(async () => {
    await prisma.$connect();
    for (const id of [USER_A, USER_B]) {
      await prisma.user.create({ data: { id, nombre: `Test User ${id}` } });
    }
    cuentaBci = await crearCuenta(USER_A, 'BCI');
    cuentaSantander = await crearCuenta(USER_A, 'Santander');
    cuentaDeB = await crearCuenta(USER_B, 'BancoEstado');

    sueldoId = await crearMovimiento(
      cuentaBci,
      'Sueldo',
      1,
      0n,
      1_000_000n,
      Bucket.Ingreso,
    );
    cargoId = await crearMovimiento(
      cuentaBci,
      'Pago a otra cuenta',
      10,
      300_000n,
      0n,
      Bucket.Deseos,
    );
    abonoId = await crearMovimiento(
      cuentaSantander,
      'Abono recibido',
      11,
      0n,
      300_000n,
      Bucket.Ingreso,
    );
    // User B has a movement of the same amount, so a cross-user pair is tempting.
    abonoDeBId = await crearMovimiento(
      cuentaDeB,
      'Abono de B',
      11,
      0n,
      300_000n,
      Bucket.Ingreso,
    );
  });

  afterAll(async () => {
    // Deleting the movements cascades to Traspaso and TraspasoDescartado.
    await prisma.transaccion.deleteMany({
      where: { accountId: { in: cuentas } },
    });
    await prisma.account.deleteMany({ where: { id: { in: cuentas } } });
    await prisma.user.deleteMany({ where: { id: { in: [USER_A, USER_B] } } });
    await prisma.$disconnect();
  });

  const sumas = async (userId: string) =>
    new PrismaResumenMesRepository(prisma).sumarPorBucket(
      userId,
      PeriodoMes.crear(PERIODO).getValue(),
    );
  const deBucket = (filas: Awaited<ReturnType<typeof sumas>>, b: Bucket) =>
    filas.find((f) => f.bucket === b)!;

  it('S1: suggests the pair of user A across both accounts, and nothing for user B', async () => {
    const a = (
      await sugerir.execute({ userId: USER_A, periodo: PERIODO })
    ).getValue();
    expect(a.sugerencias.map((s) => [s.cargo.id, s.abono.id])).toEqual([
      [cargoId, abonoId],
    ]);
    expect(a.sugerencias[0].cargo.origen).toBe('BCI');
    expect(a.sugerencias[0].abono.origen).toBe('Santander');

    const b = (
      await sugerir.execute({ userId: USER_B, periodo: PERIODO })
    ).getValue();
    expect(b.sugerencias).toEqual([]);
  });

  it('multi-tenant: user B cannot confirm, discard or undo with user A movements', async () => {
    const confirmarB = await confirmar.execute({
      userId: USER_B,
      cargoId,
      abonoId,
    });
    expect(confirmarB.getError()).toBeInstanceOf(TransaccionNoEncontradaError);

    const descartarB = await descartar.execute({
      userId: USER_B,
      cargoId,
      abonoId,
    });
    expect(descartarB.getError()).toBeInstanceOf(TransaccionNoEncontradaError);
    expect(await prisma.traspasoDescartado.count({ where: { cargoId } })).toBe(
      0,
    );
    expect(await prisma.traspaso.count({ where: { cargoId } })).toBe(0);

    // A mixed pair: user A's charge with user B's credit of the same amount.
    const mixto = await confirmar.execute({
      userId: USER_A,
      cargoId,
      abonoId: abonoDeBId,
    });
    expect(mixto.getError()).toBeInstanceOf(TransaccionNoEncontradaError);
    expect(
      await prisma.traspaso.count({ where: { abonoId: abonoDeBId } }),
    ).toBe(0);
  });

  it('S6: a discarded pair is remembered, idempotently, and no longer suggested', async () => {
    expect(
      (await descartar.execute({ userId: USER_A, cargoId, abonoId })).isOk(),
    ).toBe(true);
    expect(
      (await descartar.execute({ userId: USER_A, cargoId, abonoId })).isOk(),
    ).toBe(true);
    expect(
      await prisma.traspasoDescartado.count({ where: { cargoId, abonoId } }),
    ).toBe(1);

    const a = (
      await sugerir.execute({ userId: USER_A, periodo: PERIODO })
    ).getValue();
    expect(a.sugerencias).toEqual([]);
  });

  it('S1/S8: a pair that fails the criteria is rejected with 400 semantics', async () => {
    const invalido = await confirmar.execute({
      userId: USER_A,
      cargoId: sueldoId,
      abonoId,
    });
    expect(invalido.getError()).toBeInstanceOf(TraspasoInvalidoError);
  });

  let traspasoId: string;

  it('S1: confirming links both rows; confirming again is a 409', async () => {
    const r = await confirmar.execute({ userId: USER_A, cargoId, abonoId });
    traspasoId = r.getValue().id;

    const otra = await confirmar.execute({ userId: USER_A, cargoId, abonoId });
    expect(otra.getError()).toBeInstanceOf(TraspasoYaConfirmadoError);

    // The database also refuses a second link to the same row (race guard).
    const carrera = await writer.crear(cargoId, abonoId);
    expect(carrera.getError()).toBeInstanceOf(TraspasoYaConfirmadoError);
  });

  it('S8: neither row counts in the monthly or annual sums', async () => {
    const filas = await sumas(USER_A);
    expect(deBucket(filas, Bucket.Ingreso).totalAbono).toBe(1_000_000n);
    expect(deBucket(filas, Bucket.Deseos).totalCargo).toBe(0n);

    // User A's transfer does not touch user B's totals.
    const filasB = await sumas(USER_B);
    expect(deBucket(filasB, Bucket.Ingreso).totalAbono).toBe(300_000n);

    const anual = await new PrismaResumenAnualRepository(
      prisma,
    ).sumarPorBucketAnual(
      USER_A,
      PeriodoAnio.crear(2026).getValue(),
      DiaCorte.CALENDARIO,
    );
    const marzoIngreso = anual.find(
      (f) => f.mes === PERIODO && f.bucket === Bucket.Ingreso,
    )!;
    const marzoDeseos = anual.find(
      (f) => f.mes === PERIODO && f.bucket === Bucket.Deseos,
    )!;
    expect(marzoIngreso.totalAbono).toBe(1_000_000n);
    expect(marzoDeseos.totalCargo).toBe(0n);
  });

  it('S8: the lists return both rows flagged traspaso, the others not', async () => {
    const lista = await new PrismaMovimientosMesRepository(
      prisma,
      crypto,
    ).findByPeriodo(USER_A, PeriodoMes.crear(PERIODO).getValue());
    expect(lista.map((f) => [f.id, f.traspaso])).toEqual([
      [sueldoId, false],
      [cargoId, true],
      [abonoId, true],
    ]);

    const detalle = await new PrismaDetalleBucketRepository(
      prisma,
      crypto,
    ).findByPeriodoYBucket(
      USER_A,
      PeriodoMes.crear(PERIODO).getValue(),
      Bucket.Ingreso,
    );
    expect(detalle.map((f) => [f.id, f.traspaso]).sort()).toEqual(
      [
        [sueldoId, false],
        [abonoId, true],
      ].sort(),
    );
  });

  it('multi-tenant: user B cannot undo the transfer of user A, and it stays confirmed', async () => {
    const r = await deshacer.execute({ userId: USER_B, traspasoId });
    expect(r.getError()).toBeInstanceOf(TraspasoNoEncontradoError);
    expect(await prisma.traspaso.count({ where: { id: traspasoId } })).toBe(1);
  });

  it('S1: undoing makes both rows count again', async () => {
    expect(
      (await deshacer.execute({ userId: USER_A, traspasoId })).isOk(),
    ).toBe(true);

    const filas = await sumas(USER_A);
    expect(deBucket(filas, Bucket.Ingreso).totalAbono).toBe(1_300_000n);
    expect(deBucket(filas, Bucket.Deseos).totalCargo).toBe(300_000n);
  });

  it('S8: deleting a movement deletes its transfer, so no flag is left stale', async () => {
    await confirmar.execute({ userId: USER_A, cargoId, abonoId });
    await prisma.transaccion.delete({ where: { id: abonoId } });

    expect(await prisma.traspaso.count({ where: { cargoId } })).toBe(0);
    const filas = await sumas(USER_A);
    expect(deBucket(filas, Bucket.Deseos).totalCargo).toBe(300_000n);
  });
});
