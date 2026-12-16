import 'dotenv/config';
import type { Prisma } from '@prisma/client';
import { createPrismaClient } from '../src/infrastructure/persistence/create-prisma-client';
import { loadEnv } from '../src/config/env';

// ADR-011 §1 (#389, stage 3): the KPI views over "EventoProducto". The data
// lives in March 2020 (UTC) so no other test's events fall in the same month.
describe('KPI views (integración, ADR-011 §1)', () => {
  const prisma = createPrismaClient(loadEnv());
  const nombres = ['kpi-a@test.local', 'kpi-b@test.local', 'kpi-c@test.local'];
  const MES = new Date('2020-03-01T00:00:00.000Z');
  const t = (iso: string) => new Date(`2020-03-${iso}Z`);

  const limpiar = async () => {
    const usuarios = await prisma.user.findMany({
      where: { nombre: { in: nombres } },
      select: { id: true },
    });
    const ids = usuarios.map((u) => u.id);
    await prisma.eventoProducto.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  };

  beforeAll(async () => {
    await limpiar();
    const [a, b, c] = await Promise.all(
      nombres.map(
        async (nombre) => (await prisma.user.create({ data: { nombre } })).id,
      ),
    );
    const e = (
      userId: string,
      nombre: string,
      cuando: string,
      propiedades: Prisma.InputJsonObject = {},
    ) => ({ userId, nombre, ocurridoEn: t(cuando), propiedades });

    await prisma.eventoProducto.createMany({
      data: [
        // A: confirms on day 1, sees the month 90 s later, answers "sí" and
        // comes back on day 29.
        e(a, 'cuenta_creada', '02T10:00:00', { metodo: 'anonima' }),
        e(a, 'ingesta_preview', '03T10:00:00', {
          banco: 'BCI',
          formato: 'xlsx',
        }),
        e(a, 'ingesta_confirmada', '03T10:01:00', {
          banco: 'BCI',
          formato: 'xlsx',
          movimientos: 10,
          desconocidos: 2,
        }),
        e(a, 'resumen_visto', '03T10:02:30', { conDatos: true }),
        e(a, 'respuesta_te_sirvio', '03T10:03:00', { respuesta: 'si' }),
        e(a, 'resumen_visto', '31T12:00:00', { conDatos: true }),
        // B: a failed preview before the bank was known, a confirmation on
        // day 10 (too late to activate), a month without data 30 s later.
        e(b, 'cuenta_creada', '02T10:00:00', { metodo: 'apple' }),
        e(b, 'ingesta_fallida', '02T11:00:00', {
          etapa: 'preview',
          codigo: 'banco_no_reconocido',
          formato: 'pdf',
        }),
        e(b, 'ingesta_confirmada', '12T10:00:00', {
          banco: 'Santander',
          formato: 'pdf',
          movimientos: 5,
          desconocidos: 3,
        }),
        e(b, 'resumen_visto', '12T10:00:30', { conDatos: false }),
        e(b, 'respuesta_te_sirvio', '12T10:01:00', { respuesta: 'no' }),
        // C: a summary stamped before the account (a slow device clock) and
        // a confirmation from before the counts existed.
        e(c, 'cuenta_creada', '02T10:00:00', { metodo: 'google' }),
        e(c, 'resumen_visto', '02T09:59:00', { conDatos: true }),
        e(c, 'ingesta_confirmada', '20T10:00:00', {
          banco: 'BCI',
          formato: 'xlsx',
        }),
      ],
    });
  });

  afterAll(async () => {
    await limpiar();
    await prisma.$disconnect();
  });

  it('activation: accounts that confirmed a statement within 7 days', async () => {
    expect(
      await prisma.$queryRaw`
        SELECT cuentas_nuevas::int, activadas::int, porcentaje::float8
        FROM kpi_activacion WHERE mes = ${MES}`,
    ).toEqual([{ cuentas_nuevas: 3, activadas: 1, porcentaje: 33.3 }]);
  });

  it('onboarding time: to the first summary with data, never before the account', async () => {
    expect(
      await prisma.$queryRaw`
        SELECT cuentas_nuevas::int, con_resumen::int, mediana_segundos::float8
        FROM kpi_tiempo_onboarding WHERE mes = ${MES}`,
    ).toEqual([
      // A: from day 2 10:00 to day 3 10:02:30.
      { cuentas_nuevas: 3, con_resumen: 1, mediana_segundos: 86_550 },
    ]);
  });

  it('time to understand the month: confirmation to summary, and the answers', async () => {
    expect(
      await prisma.$queryRaw`
        SELECT confirmaciones::int, con_resumen::int, mediana_segundos::float8,
               respuestas::int, respuestas_si::int, porcentaje_si::float8
        FROM kpi_tiempo_entender_mes WHERE mes = ${MES}`,
    ).toEqual([
      {
        confirmaciones: 3,
        con_resumen: 2,
        // 90 s (A) and 30 s (B).
        mediana_segundos: 60,
        respuestas: 2,
        respuestas_si: 1,
        porcentaje_si: 50,
      },
    ]);
  });

  it('30-day retention: active on days 28 to 35', async () => {
    expect(
      await prisma.$queryRaw`
        SELECT cuentas_nuevas::int, activas::int, porcentaje::float8
        FROM kpi_retencion_30_dias WHERE mes = ${MES}`,
    ).toEqual([{ cuentas_nuevas: 3, activas: 1, porcentaje: 33.3 }]);
  });

  it('ingestion success: successful previews over attempts, by bank and format', async () => {
    expect(
      await prisma.$queryRaw`
        SELECT banco, formato, intentos::int, exitosas::int, porcentaje::float8
        FROM kpi_exito_ingesta WHERE mes = ${MES}
        ORDER BY banco NULLS LAST`,
    ).toEqual([
      {
        banco: 'BCI',
        formato: 'xlsx',
        intentos: 1,
        exitosas: 1,
        porcentaje: 100,
      },
      { banco: null, formato: 'pdf', intentos: 1, exitosas: 0, porcentaje: 0 },
    ]);
  });

  it('ingestion failures by stage, bank, format and code', async () => {
    expect(
      await prisma.$queryRaw`
        SELECT etapa, banco, formato, codigo, fallas::int
        FROM kpi_fallas_ingesta WHERE mes = ${MES}`,
    ).toEqual([
      {
        etapa: 'preview',
        banco: null,
        formato: 'pdf',
        codigo: 'banco_no_reconocido',
        fallas: 1,
      },
    ]);
  });

  it('classification quality: share of Desconocido, only events with counts', async () => {
    expect(
      await prisma.$queryRaw`
        SELECT confirmaciones::int, movimientos::int, desconocidos::int, porcentaje::float8
        FROM kpi_calidad_clasificacion WHERE mes = ${MES}`,
    ).toEqual([
      { confirmaciones: 2, movimientos: 15, desconocidos: 5, porcentaje: 33.3 },
    ]);
  });
});
