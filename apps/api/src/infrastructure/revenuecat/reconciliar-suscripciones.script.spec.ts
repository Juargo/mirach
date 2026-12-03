import {
  ejecutar,
  formatearResumen,
  leerConfiguracion,
  main,
  type Salida,
} from './reconciliar-suscripciones.script';

function salidaEnMemoria() {
  const lineas: string[] = [];
  const errores: string[] = [];
  const salida: Salida = {
    log: (mensaje) => lineas.push(mensaje),
    error: (mensaje) => errores.push(mensaje),
  };
  return { salida, lineas, errores };
}

const resumen = (cambios: Partial<Record<string, number>> = {}) => ({
  revisadas: 5,
  cambiadas: 2,
  sinCambio: 3,
  fallidas: 0,
  ...cambios,
});

describe('reconciliar-suscripciones script', () => {
  describe('ejecutar', () => {
    it('imprime una línea de resumen y sale con 0 si ninguna falló', async () => {
      const { salida, lineas, errores } = salidaEnMemoria();

      const codigo = await ejecutar({ execute: async () => resumen() }, salida);

      expect(codigo).toBe(0);
      expect(lineas).toEqual([
        'reconciliación: 5 revisadas, 2 cambiadas, 3 sin cambio, 0 fallidas',
      ]);
      expect(errores).toEqual([]);
    });

    it('sale con 1 si alguna cuenta falló, e imprime igual el resumen', async () => {
      const { salida, lineas } = salidaEnMemoria();

      const codigo = await ejecutar(
        { execute: async () => resumen({ revisadas: 4, fallidas: 1 }) },
        salida,
      );

      expect(codigo).toBe(1);
      expect(lineas).toEqual([
        'reconciliación: 4 revisadas, 2 cambiadas, 3 sin cambio, 1 fallidas',
      ]);
    });

    it('sale con 1 si el trabajo no pudo ni empezar, sin filtrar el detalle', async () => {
      const { salida, lineas, errores } = salidaEnMemoria();

      const codigo = await ejecutar(
        {
          execute: async () => {
            throw new Error('postgres://u:clave@host/db caído');
          },
        },
        salida,
      );

      expect(codigo).toBe(1);
      expect(lineas).toEqual([]);
      expect(errores).toHaveLength(1);
      expect(errores[0]).not.toContain('clave');
    });
  });

  it('formatearResumen', () => {
    expect(
      formatearResumen(resumen({ revisadas: 0, cambiadas: 0, sinCambio: 0 })),
    ).toBe(
      'reconciliación: 0 revisadas, 0 cambiadas, 0 sin cambio, 0 fallidas',
    );
  });

  describe('configuración (S17.7)', () => {
    it('lee la clave y el proyecto, sin espacios', () => {
      expect(
        leerConfiguracion({
          REVENUECAT_API_KEY: ' sk_x ',
          REVENUECAT_PROJECT_ID: ' proj_1 ',
        }),
      ).toEqual({ apiKey: 'sk_x', projectId: 'proj_1' });
    });

    it.each([
      [{ REVENUECAT_PROJECT_ID: 'p' }, ['REVENUECAT_API_KEY']],
      [
        { REVENUECAT_API_KEY: 'sk_x', REVENUECAT_PROJECT_ID: '  ' },
        ['REVENUECAT_PROJECT_ID'],
      ],
      [{}, ['REVENUECAT_API_KEY', 'REVENUECAT_PROJECT_ID']],
    ])('nombra lo que falta: %j', (env, faltan) => {
      expect(leerConfiguracion(env)).toEqual({ faltan });
    });

    it('main sin configuración sale con 1 y nombra la variable, sin tocar la base', async () => {
      const { salida, errores } = salidaEnMemoria();

      const codigo = await main(
        { REVENUECAT_API_KEY: 'sk_x', DATABASE_URL: 'postgres://nadie' },
        salida,
      );

      expect(codigo).toBe(1);
      expect(errores).toEqual([
        'reconciliación requiere REVENUECAT_PROJECT_ID en el entorno.',
      ]);
    });

    it('main sin base de datos sale con 1 y la nombra', async () => {
      const { salida, errores } = salidaEnMemoria();

      const codigo = await main(
        { REVENUECAT_API_KEY: 'sk_x', REVENUECAT_PROJECT_ID: 'p' },
        salida,
      );

      expect(codigo).toBe(1);
      expect(errores[0]).toContain('DATABASE_URL');
    });
  });
});
