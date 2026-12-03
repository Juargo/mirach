import { ObtenerPlanUseCase } from './obtener-plan.use-case';
import type { IPlanReader } from '../ports/plan-reader.port';
import type { IBancosPlanGratis } from '../services/limite-bancos-plan-gratis';
import {
  EstadoSuscripcion,
  MotivoPermiso,
  OrigenSuscripcion,
  Plan,
  TiendaSuscripcion,
  type DerechosCuenta,
  type ReglaPrueba,
} from '../../domain/value-objects/plan';

const ahora = new Date('2026-12-10T12:00:00.000Z');
const enUnMes = new Date('2027-01-10T12:00:00.000Z');

const creada = new Date('2026-12-01T12:00:00.000Z');
const REGLA: ReglaPrueba = {
  cobroActivoDesde: new Date('2026-11-01T00:00:00.000Z'),
  diasPrueba: 0,
  diasAviso: 3,
};

function crear(
  derechos: Omit<DerechosCuenta, 'cuentaCreadaEn'>,
  regla: ReglaPrueba = REGLA,
  cuposFundador: number | null = null,
  vendidos = 0,
  bancosUsados: string[] = [],
) {
  const reader: IPlanReader = {
    leer: vi.fn().mockResolvedValue({ cuentaCreadaEn: creada, ...derechos }),
    contarFundadoresVendidos: vi.fn().mockResolvedValue(vendidos),
  };
  const bancos: IBancosPlanGratis = {
    bancosDeLaCuenta: vi
      .fn()
      .mockResolvedValue({ maximo: 2, usados: bancosUsados }),
  };
  const useCase = new ObtenerPlanUseCase(
    reader,
    { ahora: () => ahora },
    regla,
    cuposFundador,
    bancos,
  );
  return { reader, bancos, useCase };
}

describe('ObtenerPlanUseCase', () => {
  it('lee los derechos del usuario de la sesión', async () => {
    const { reader, useCase } = crear({ suscripcion: null, permisos: [] });

    await useCase.execute({ userId: 'user-1' });

    expect(reader.leer).toHaveBeenCalledExactlyOnceWith('user-1');
  });

  it('sin derechos guardados responde el plan gratis', async () => {
    const { useCase } = crear({ suscripcion: null, permisos: [] });

    expect(await useCase.execute({ userId: 'user-1' })).toEqual({
      plan: Plan.Gratis,
      origen: null,
      venceEn: null,
      renueva: false,
      producto: null,
      tienda: null,
      prueba: null,
      fundador: null,
      bancos: { maximo: 2, usados: [] },
    });
  });

  it('con una suscripción vigente responde Plus con su producto y tienda', async () => {
    const { useCase } = crear({
      suscripcion: {
        estado: EstadoSuscripcion.Activa,
        producto: 'plus_anual',
        tienda: TiendaSuscripcion.PlayStore,
        venceEn: enUnMes,
      },
      permisos: [],
    });

    expect(await useCase.execute({ userId: 'user-1' })).toEqual({
      plan: Plan.Plus,
      origen: OrigenSuscripcion,
      venceEn: enUnMes,
      renueva: true,
      producto: 'plus_anual',
      tienda: TiendaSuscripcion.PlayStore,
      prueba: null,
      fundador: null,
      bancos: null,
    });
  });

  it('aplica la regla de la prueba a la fecha de creación de la cuenta', async () => {
    const { useCase } = crear(
      { suscripcion: null, permisos: [] },
      { ...REGLA, diasPrueba: 30 },
    );

    expect(await useCase.execute({ userId: 'user-1' })).toMatchObject({
      plan: Plan.Plus,
      origen: MotivoPermiso.Prueba,
      prueba: {
        venceEn: new Date('2026-12-31T12:00:00.000Z'),
        vigente: true,
        avisoDiasRestantes: null,
      },
    });
  });

  it('sin fecha de activación del cobro responde Plus por el lanzamiento', async () => {
    const { useCase } = crear(
      { suscripcion: null, permisos: [] },
      { ...REGLA, cobroActivoDesde: null },
    );

    expect(await useCase.execute({ userId: 'user-1' })).toMatchObject({
      plan: Plan.Plus,
      origen: 'lanzamiento',
      prueba: null,
      fundador: null,
    });
  });

  describe('bancos del plan gratis (S16)', () => {
    const sinDerechos = { suscripcion: null, permisos: [] };

    it('en el plan gratis lista los bancos que cuentan, en orden, con el máximo', async () => {
      const { bancos, useCase } = crear(sinDerechos, REGLA, null, 0, [
        'BCI',
        'Santander',
      ]);

      const plan = await useCase.execute({ userId: 'user-1' });

      expect(plan.bancos).toEqual({ maximo: 2, usados: ['BCI', 'Santander'] });
      expect(bancos.bancosDeLaCuenta).toHaveBeenCalledExactlyOnceWith('user-1');
    });

    it('con Plus es null y no consulta los bancos', async () => {
      const { bancos, useCase } = crear(
        { ...sinDerechos },
        { ...REGLA, cobroActivoDesde: null },
        null,
        0,
        ['BCI'],
      );

      const plan = await useCase.execute({ userId: 'user-1' });

      expect(plan.plan).toBe(Plan.Plus);
      expect(plan.bancos).toBeNull();
      expect(bancos.bancosDeLaCuenta).not.toHaveBeenCalled();
    });
  });

  it('evalúa la vigencia con el reloj inyectado', async () => {
    const { useCase } = crear({
      suscripcion: null,
      permisos: [
        {
          motivo: MotivoPermiso.Prueba,
          otorgadoEn: new Date('2026-11-10T12:00:00.000Z'),
          venceEn: ahora,
          revocadoEn: null,
        },
      ],
    });

    const plan = await useCase.execute({ userId: 'user-1' });

    expect(plan.plan).toBe(Plan.Gratis);
  });

  describe('cupos del plan Fundador (PLA-10)', () => {
    const sinDerechos = { suscripcion: null, permisos: [] };

    it('sin el Fundador en venta no cuenta nada y responde null', async () => {
      const { reader, useCase } = crear(sinDerechos, REGLA, null, 7);

      const plan = await useCase.execute({ userId: 'user-1' });

      expect(plan.fundador).toBeNull();
      expect(reader.contarFundadoresVendidos).not.toHaveBeenCalled();
    });

    it('informa los cupos que quedan', async () => {
      const { useCase } = crear(sinDerechos, REGLA, 100, 37);

      const plan = await useCase.execute({ userId: 'user-1' });

      expect(plan.fundador).toEqual({
        cuposTotales: 100,
        cuposDisponibles: 63,
      });
    });

    it.each([
      ['justo los cupos', 100],
      ['más que los cupos', 103],
    ])(
      'con %s vendidos no queda ninguno, nunca un número negativo',
      async (_caso, vendidos) => {
        const { useCase } = crear(sinDerechos, REGLA, 100, vendidos);

        const plan = await useCase.execute({ userId: 'user-1' });

        expect(plan.fundador).toEqual({
          cuposTotales: 100,
          cuposDisponibles: 0,
        });
      },
    );
  });
});
