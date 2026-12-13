import { esEstadoCuentaTarjeta } from './estado-cuenta-tarjeta';
import { PagedTokens } from './pdf-text-extractor';

function tokens(...strs: string[]): PagedTokens {
  return strs.map((str, i) => ({ str, page: 1, x: 20, y: 700 - i * 12 }));
}

describe('esEstadoCuentaTarjeta', () => {
  // Titles copied verbatim from real statements (2026-12-12): Banco de Chile,
  // Santander and BCI. BCI prints CREDITO without the accent.
  it.each([
    ['Banco de Chile', 'ESTADO DE CUENTA NACIONAL DE TARJETA DE CRÉDITO'],
    ['Santander', 'ESTADO DE CUENTA EN MONEDA NACIONAL DE TARJETA DE CRÉDITO'],
    ['BCI', 'ESTADO DE CUENTA NACIONAL DE TARJETA DE CREDITO'],
  ])('recognizes the %s title next to CUPO TOTAL', (_banco, titulo) => {
    expect(esEstadoCuentaTarjeta(tokens(titulo, 'CUPO TOTAL'))).toBe(true);
  });

  it('needs the CUPO TOTAL line: a title alone is not enough', () => {
    expect(
      esEstadoCuentaTarjeta(
        tokens('ESTADO DE CUENTA NACIONAL DE TARJETA DE CRÉDITO'),
      ),
    ).toBe(false);
  });

  it('does not take a card number label for the title', () => {
    expect(
      esEstadoCuentaTarjeta(tokens('N° DE TARJETA DE CRÉDITO', 'CUPO TOTAL')),
    ).toBe(false);
  });

  it.each([
    ['the Banco de Chile account statement header', 'Estado de Cuenta'],
    [
      'the BCI letter-spaced legal text',
      'E S T A D O   D E   C U E N T A   L I N E A   D E   S O B R E G I R O',
    ],
    [
      'the Santander footer',
      'aprobado este estado de cuenta si dentro de 30 dias',
    ],
  ])('ignores %s', (_n, texto) => {
    expect(esEstadoCuentaTarjeta(tokens(texto, 'CUPO TOTAL'))).toBe(false);
  });
});
