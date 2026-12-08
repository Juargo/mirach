import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ItauPdfStrategy } from './itau.strategy';
import { PdfTextExtractor, PagedTokens } from '../pdf-text-extractor';
import { BancoConocido } from '../../../domain/value-objects/nombre-banco';
import { TipoCuentaConocido } from '../../../domain/value-objects/tipo-cuenta';
import { Transaccion } from '../../../domain/value-objects/transaccion';
import { normalizarTransaccionesPdf } from '../pdf-normalization';

const fixturesDir = join(__dirname, '../../../../test/fixtures/pdf');

async function tokensPagina1(archivo: string): Promise<PagedTokens> {
  const buffer = await readFile(join(fixturesDir, archivo));
  const extractor = new PdfTextExtractor();
  const result = await extractor.extract(buffer, archivo);
  if (result.isFail()) {
    throw new Error(`fixture no cargó: ${archivo}`);
  }
  return result.getValue().filter((t) => t.page === 1);
}

describe('ItauPdfStrategy', () => {
  const strategy = new ItauPdfStrategy();

  it('matches: reconoce la cartola histórica de Itaú', async () => {
    const tokens = await tokensPagina1('itau-cartola-test.pdf');
    expect(strategy.matches(tokens)).toBe(true);
  });

  it('extract: retorna Itaú, CuentaCorriente y el número de cuenta del encabezado', async () => {
    const tokens = await tokensPagina1('itau-cartola-test.pdf');
    expect(strategy.extract(tokens)).toEqual({
      banco: BancoConocido.Itau,
      tipoCuenta: TipoCuentaConocido.CuentaCorriente,
      numeroCuenta: '123456789',
    });
  });

  it('matches: no reconoce las cartolas de los otros bancos', async () => {
    for (const archivo of [
      'bancoestado-cartola-test.pdf',
      'bancochile-cartola-test.pdf',
      'santander-cartola-test.pdf',
      'bci-cartola-test.pdf',
      'bci-cartola-variante-test.pdf',
    ]) {
      const tokens = await tokensPagina1(archivo);
      expect(strategy.matches(tokens)).toBe(false);
    }
  });

  describe('getEstructura', () => {
    const estructura = strategy.getEstructura();
    const periodo = { desde: '2026-11-01', hasta: '2026-11-30' };

    /**
     * Geometría medida en una cartola real (2026-12-06): los montos van
     * alineados a la DERECHA en fuente proporcional de 9 pt (5 pt por dígito
     * o "$", 2,5 pt por punto), con borde derecho en x=415,4 (cargos),
     * x=491,0 (abonos) y x=561,2 (saldo). Cada fila imprime las DOS columnas
     * de dinero: la que no aplica trae "$0".
     */
    const BORDE_DERECHO = { cargo: 415.4, abono: 491.0, saldo: 561.2 };

    function inicio(monto: string, columna: keyof typeof BORDE_DERECHO) {
      let ancho = 0;
      for (const caracter of monto) {
        ancho += caracter === '.' ? 2.5 : 5;
      }
      return BORDE_DERECHO[columna] - ancho;
    }

    function fila(cargo: string, abono: string): PagedTokens {
      const y = 417.1;
      return [
        { str: '', x: 40, y, page: 1 },
        { str: '02/11', x: 40, y, page: 1 },
        { str: ' ', x: 62.5, y, page: 1 },
        { str: '000000000', x: 99.4, y, page: 1 },
        { str: ' ', x: 144.4, y, page: 1 },
        { str: 'Comercio Ficticio Ciudad C', x: 175, y, page: 1 },
        { str: ' ', x: 300, y, page: 1 },
        { str: cargo, x: inicio(cargo, 'cargo'), y, page: 1 },
        { str: ' ', x: 415.4, y, page: 1 },
        { str: abono, x: inicio(abono, 'abono'), y, page: 1 },
        { str: ' ', x: 491, y, page: 1 },
        { str: '$1.454.010', x: inicio('$1.454.010', 'saldo'), y, page: 1 },
      ];
    }

    function esperada(cargo: bigint, abono: bigint): Transaccion {
      return Transaccion.crear({
        fecha: new Date(Date.UTC(2026, 10, 2)),
        descripcion: 'Comercio Ficticio Ciudad C',
        cargo,
        abono,
      }).getValue();
    }

    it.each([
      ['$7', 7n],
      ['$950', 950n],
      ['$4.800', 4800n],
      ['$125.300', 125300n],
      ['$12.500.000', 12500000n],
      ['$9.999.999.999', 9999999999n],
    ])(
      'cargo %s con "$0" en abonos se lee como cargo',
      (monto: string, valor: bigint) => {
        const resultado = normalizarTransaccionesPdf(
          fila(monto, '$0'),
          estructura,
          periodo,
        );

        expect(resultado.isOk()).toBe(true);
        expect(resultado.getValue()).toEqual([esperada(valor, 0n)]);
      },
    );

    it.each([
      ['$7', 7n],
      ['$950', 950n],
      ['$4.210', 4210n],
      ['$850.000', 850000n],
      ['$12.345.678', 12345678n],
      ['$9.999.999.999', 9999999999n],
    ])(
      'abono %s con "$0" en cargos se lee como abono',
      (monto: string, valor: bigint) => {
        const resultado = normalizarTransaccionesPdf(
          fila('$0', monto),
          estructura,
          periodo,
        );

        expect(resultado.isOk()).toBe(true);
        expect(resultado.getValue()).toEqual([esperada(0n, valor)]);
      },
    );

    it('el saldo anterior y los resúmenes (montos sin fecha) no son movimientos', () => {
      const tokens: PagedTokens = [
        { str: 'Saldo anterior cuenta corriente', x: 452.9, y: 505.9, page: 1 },
        { str: '$1.500.000', x: 445.5, y: 495.1, page: 1 },
        ...fila('$4.800', '$0'),
        { str: 'Resumen de Movimientos', x: 36, y: 165.3, page: 1 },
        { str: 'Giros cajeros automáticos', x: 186.5, y: 143.5, page: 1 },
        { str: '$100.000', x: 219.7, y: 132.7, page: 1 },
        { str: '$185.300', x: 354.7, y: 132.7, page: 1 },
        { str: '$13.199.888', x: 478.5, y: 110.9, page: 1 },
      ];

      const resultado = normalizarTransaccionesPdf(tokens, estructura, periodo);

      expect(resultado.isOk()).toBe(true);
      expect(resultado.getValue()).toEqual([esperada(4800n, 0n)]);
    });

    it('banco es Itaú', () => {
      expect(estructura.banco).toBe(BancoConocido.Itau);
    });

    it('infiere el año desde el inicio del período (formato DD/MM sin año)', () => {
      expect(estructura.formatoFecha).toBe('DD/MM');
      expect(estructura.fuenteAnio).toEqual({
        kind: 'inferido',
        desde: 'periodo-inicio',
      });
    });

    it('el ancla de período lee las dos fechas con mes abreviado', () => {
      const texto = 'Período   : 01-Nov-2026 - 30-Nov-2026 Código Postal';
      expect(texto.match(estructura.anclasPeriodo.desde)?.[1]).toBe(
        '01-Nov-2026',
      );
      expect(texto.match(estructura.anclasPeriodo.hasta)?.[1]).toBe(
        '30-Nov-2026',
      );
    });

    it('el ancla de período no acepta un mes que no sabe convertir', () => {
      const texto = 'Período   : 01-Xyz-2026 - 30-Xyz-2026';
      expect(texto.match(estructura.anclasPeriodo.desde)).toBeNull();
      expect(texto.match(estructura.anclasPeriodo.hasta)).toBeNull();
    });
  });
});
