import 'dotenv/config';
import { createPrismaClient } from '../src/infrastructure/persistence/create-prisma-client';
import { loadEnv } from '../src/config/env';
import { PrismaDerechosPlusWriter } from '../src/infrastructure/persistence/prisma-derechos-plus.writer';
import { PrismaSuscripcionesPorVencerReader } from '../src/infrastructure/persistence/prisma-suscripciones-por-vencer.reader';
import { ReconciliarSuscripcionesUseCase } from '../src/application/use-cases/reconciliar-suscripciones.use-case';
import type { IConsultaSuscripcionesTienda } from '../src/application/ports/consulta-suscripciones-tienda.port';
import { TiendaSuscripcion } from '../src/domain/value-objects/plan';
import type { SuscripcionDeTienda } from '../src/domain/value-objects/suscripcion-de-tienda';
import { Result } from '../src/shared/result';
import { NoOpLogger } from './support/logger.double';

const RUN_ID = `reconciliar-int-${Date.now()}`;
const AHORA = new Date('2026-12-10T12:00:00.000Z');
const HORA = 3_600_000;
const en = (horas: number) => new Date(AHORA.getTime() + horas * HORA);
const RENOVADA = new Date('2027-01-10T12:00:00.000Z');

describe('reconciliación de suscripciones (integración, S17)', () => {
  const prisma = createPrismaClient(loadEnv());
  const lector = new PrismaSuscripcionesPorVencerReader(prisma);
  const ids = {
    dentro: `${RUN_ID}-dentro`,
    ayer: `${RUN_ID}-ayer`,
    hace4Dias: `${RUN_ID}-hace4dias`,
    pasadoManana: `${RUN_ID}-pasado-manana`,
    vencida: `${RUN_ID}-vencida`,
    limite: `${RUN_ID}-limite`,
  };
  const usuarios = Object.values(ids);
  const cuenta = { where: { userId: { in: usuarios } } };

  const guardar = (userId: string, venceEn: Date, estado = 'activa') =>
    prisma.suscripcion.create({
      data: {
        userId,
        producto: 'plus_mensual',
        estado,
        tienda: 'app_store',
        venceEn,
        ultimoEventoEn: new Date('2026-11-10T12:00:00.000Z'),
      },
    });

  const limpiar = async () => {
    await prisma.suscripcion.deleteMany(cuenta);
    await prisma.eventoSuscripcionProcesado.deleteMany({
      where: { id: { contains: RUN_ID } },
    });
  };

  beforeAll(async () => {
    for (const id of usuarios) {
      await prisma.user.create({ data: { id, nombre: id } });
    }
  });

  beforeEach(async () => {
    await limpiar();
    await guardar(ids.dentro, en(5));
    await guardar(ids.ayer, en(-24), 'en_gracia');
    await guardar(ids.hace4Dias, en(-96));
    await guardar(ids.pasadoManana, en(30));
    await guardar(ids.vencida, en(2), 'vencida');
    await guardar(ids.limite, en(24));
  });

  afterAll(async () => {
    await limpiar();
    await prisma.user.deleteMany({ where: { id: { in: usuarios } } });
    await prisma.$disconnect();
  });

  it('el lector devuelve solo userId, estado, producto y fecha de las no vencidas dentro de la ventana', async () => {
    const filas = (await lector.entre(en(-72), en(24))).filter((fila) =>
      fila.userId.startsWith(RUN_ID),
    );

    expect(filas).toEqual([
      {
        userId: ids.ayer,
        estado: 'en_gracia',
        producto: 'plus_mensual',
        venceEn: en(-24),
      },
      {
        userId: ids.dentro,
        estado: 'activa',
        producto: 'plus_mensual',
        venceEn: en(5),
      },
      {
        userId: ids.limite,
        estado: 'activa',
        producto: 'plus_mensual',
        venceEn: en(24),
      },
    ]);
  });

  it('guarda lo que dice la tienda por el escritor, y una segunda corrida no cambia nada', async () => {
    const renovada: SuscripcionDeTienda = {
      producto: 'plus_mensual',
      tienda: TiendaSuscripcion.AppStore,
      daAcceso: true,
      enGracia: false,
      seRenueva: true,
      venceEn: RENOVADA,
    };
    const tienda: IConsultaSuscripcionesTienda = {
      suscripciones: async (userId) =>
        Result.ok(
          userId === ids.ayer
            ? [{ ...renovada, daAcceso: false, venceEn: en(-24) }]
            : userId === ids.dentro
              ? [renovada]
              : [],
        ),
    };
    const casoDeUso = new ReconciliarSuscripcionesUseCase(
      lector,
      tienda,
      new PrismaDerechosPlusWriter(prisma),
      { ahora: () => AHORA },
      new NoOpLogger(),
    );

    const primera = await casoDeUso.execute();
    const filas = await prisma.suscripcion.findMany({
      where: cuenta.where,
      orderBy: { userId: 'asc' },
    });
    const por = (userId: string) => filas.find((f) => f.userId === userId);

    expect(primera.cambiadas).toBe(2);
    expect(por(ids.dentro)).toMatchObject({
      estado: 'activa',
      venceEn: RENOVADA,
      ultimoEventoEn: AHORA,
    });
    expect(por(ids.ayer)).toMatchObject({
      estado: 'vencida',
      venceEn: en(-24),
    });
    expect(por(ids.hace4Dias)).toMatchObject({
      estado: 'activa',
      venceEn: en(-96),
    });
    expect(por(ids.limite)).toMatchObject({
      estado: 'activa',
      venceEn: en(24),
    });

    const segunda = await casoDeUso.execute();
    expect(segunda.cambiadas).toBe(0);
    expect(segunda.revisadas).toBeLessThan(primera.revisadas);
  });
});
