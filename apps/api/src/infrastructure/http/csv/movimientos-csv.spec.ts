import { describe, expect, it } from 'vitest';
import { aCsvMovimientos, nombreArchivoExportacion } from './movimientos-csv';
import type { MovimientoMesRow } from '../../../application/ports/movimientos-mes.port';
import { Bucket } from '../../../domain/value-objects/bucket';

const BOM = '﻿';
const HEADER =
  'Fecha;Descripción;Monto;Bloque;Categoría;Origen;Ignorado;Sobregiro;Traspaso';

function fila(over: Partial<MovimientoMesRow> = {}): MovimientoMesRow {
  return {
    id: 'tx-1',
    fecha: new Date('2026-03-05T00:00:00.000Z'),
    descripcion: 'Supermercado Lider',
    cargo: 45990n,
    abono: 0n,
    banco: 'Banco de Chile',
    tipoCuenta: 'Cuenta Corriente',
    numeroCuenta: '00-123-45678-90',
    bucket: Bucket.Necesidades,
    categoria: { id: 'cat-1', nombre: 'Supermercado' },
    ignorado: false,
    sobregiro: false,
    traspaso: false,
    ...over,
  };
}

function lineas(csv: string): string[] {
  expect(csv.startsWith(BOM)).toBe(true);
  expect(csv.endsWith('\r\n')).toBe(true);
  return csv.slice(BOM.length, -2).split('\r\n');
}

describe('aCsvMovimientos (PRI-04)', () => {
  it('writes only the BOM and the header when there are no movements', () => {
    expect(aCsvMovimientos([])).toBe(`${BOM}${HEADER}\r\n`);
  });

  it('writes one CRLF line per movement with every column', () => {
    const csv = aCsvMovimientos([
      fila(),
      fila({
        id: 'tx-2',
        fecha: new Date('2026-04-01T00:00:00.000Z'),
        descripcion: 'Sueldo',
        cargo: 0n,
        abono: 1850000n,
        bucket: Bucket.Ingreso,
        categoria: { id: 'cat-2', nombre: 'Sueldo' },
      }),
    ]);

    expect(lineas(csv)).toEqual([
      HEADER,
      '2026-03-05;Supermercado Lider;-45990;Necesidades;Supermercado;Banco de Chile;No;No;No',
      '2026-04-01;Sueldo;1850000;Ingreso;Sueldo;Banco de Chile;No;No;No',
    ]);
  });

  it('never exports the account number nor the account type', () => {
    const csv = aCsvMovimientos([fila()]);
    expect(csv).not.toContain('00-123-45678-90');
    expect(csv).not.toContain('Cuenta Corriente');
  });

  it('shows Deseos as Gustos, the name the user sees', () => {
    const [, linea] = lineas(
      aCsvMovimientos([fila({ bucket: Bucket.Deseos })]),
    );
    expect(linea.split(';')[3]).toBe('Gustos');
  });

  it('writes Ahorro as is', () => {
    const [, linea] = lineas(
      aCsvMovimientos([fila({ bucket: Bucket.Ahorro })]),
    );
    expect(linea.split(';')[3]).toBe('Ahorro');
  });

  it('leaves the category empty when the movement has none', () => {
    const [, linea] = lineas(aCsvMovimientos([fila({ categoria: null })]));
    expect(linea.split(';')[4]).toBe('');
  });

  it('writes Manual as the origin of a manual movement', () => {
    const [, linea] = lineas(aCsvMovimientos([fila({ banco: '' })]));
    expect(linea.split(';')[5]).toBe('Manual');
  });

  it('writes Sí for an ignored movement', () => {
    const [, linea] = lineas(aCsvMovimientos([fila({ ignorado: true })]));
    expect(linea.split(';')[6]).toBe('Sí');
  });

  it('writes Sí in the last column for an overdraft credit (rule 15)', () => {
    const [, linea] = lineas(
      aCsvMovimientos([fila({ cargo: 0n, abono: 50000n, sobregiro: true })]),
    );
    expect(linea.split(';')[6]).toBe('No');
    expect(linea.split(';')[7]).toBe('Sí');
  });

  it('writes Sí in the last column for a movement of an own transfer (rule 4)', () => {
    const [, linea] = lineas(
      aCsvMovimientos([fila({ cargo: 0n, abono: 50000n, traspaso: true })]),
    );
    expect(linea.split(';')[7]).toBe('No');
    expect(linea.split(';')[8]).toBe('Sí');
  });

  it('computes the amount as abono minus cargo with exact integers', () => {
    const grande = 9007199254740993n; // above Number.MAX_SAFE_INTEGER
    const [, a, b] = lineas(
      aCsvMovimientos([
        fila({ cargo: grande, abono: 0n }),
        fila({ id: 'tx-2', cargo: 100n, abono: 250n }),
      ]),
    );
    expect(a.split(';')[2]).toBe('-9007199254740993');
    expect(b.split(';')[2]).toBe('150');
  });

  it('quotes a field with a separator, a quote or a line break, doubling the quotes', () => {
    const [, linea] = lineas(
      aCsvMovimientos([fila({ descripcion: 'Pago "Juan"; cuota\n2' })]),
    );
    expect(linea).toBe(
      '2026-03-05;"Pago ""Juan""; cuota\n2";-45990;Necesidades;Supermercado;Banco de Chile;No;No;No',
    );
  });

  it.each([
    ['=SUMA(A1)', "'=SUMA(A1)"],
    ['+56 9 1234', "'+56 9 1234"],
    ['-algo', "'-algo"],
    ['@cmd', "'@cmd"],
    ['\tTAB', "'\tTAB"],
    ['\rCR', '"\'\rCR"'], // a CR also forces quoting
  ])(
    'prefixes a text field that starts like a formula (%j) with an apostrophe',
    (descripcion, esperado) => {
      const csv = aCsvMovimientos([fila({ descripcion })]);
      expect(csv).toContain(`\r\n2026-03-05;${esperado};-45990;`);
    },
  );

  it('also neutralizes formulas in the category and the origin', () => {
    const [, linea] = lineas(
      aCsvMovimientos([
        fila({ categoria: { id: 'c', nombre: '=1+1' }, banco: '@banco' }),
      ]),
    );
    expect(linea.split(';')[4]).toBe("'=1+1");
    expect(linea.split(';')[5]).toBe("'@banco");
  });

  it.each([
    ['', '2026-03-05;;-45990;'],
    ["'=x", "2026-03-05;'=x;-45990;"],
    ['a\rb', '2026-03-05;"a\rb";-45990;'],
    ['é;ñ ✓', '2026-03-05;"é;ñ ✓";-45990;'],
  ])('keeps the edge case %j safe and readable', (descripcion, inicio) => {
    const csv = aCsvMovimientos([fila({ descripcion })]);
    expect(csv).toContain(`\r\n${inicio}`);
  });

  it('writes a zero amount when cargo and abono cancel out', () => {
    const [, linea] = lineas(
      aCsvMovimientos([fila({ cargo: 10n, abono: 10n })]),
    );
    expect(linea.split(';')[2]).toBe('0');
  });

  it('quotes a bank name holding the separator', () => {
    const csv = aCsvMovimientos([fila({ banco: 'A;B' })]);
    expect(csv).toContain(';"A;B";No;No;No\r\n');
  });

  it('never prefixes a negative amount', () => {
    const [, linea] = lineas(aCsvMovimientos([fila()]));
    expect(linea.split(';')[2]).toBe('-45990');
  });
});

describe('nombreArchivoExportacion', () => {
  it('uses the UTC date of the export', () => {
    expect(nombreArchivoExportacion(new Date('2026-12-10T23:30:00.000Z'))).toBe(
      'mirach-movimientos-2026-12-10.csv',
    );
  });
});
