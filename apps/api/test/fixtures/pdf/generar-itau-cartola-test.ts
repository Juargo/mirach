/**
 * Genera `itau-cartola-test.pdf`: una cartola histórica de cuenta corriente
 * de Itaú, SINTÉTICA, con la geometría medida en una cartola real
 * (2026-12-06, fuera de este repo). Ningún dato corresponde a una persona o
 * cuenta real.
 *
 * Qué replica de la cartola real:
 *   - Dos páginas: el encabezado de la tabla se repite en la segunda y el
 *     pie "Itaú Phone y Emergencias Bancarias" va en todas.
 *   - Cada fila imprime SIEMPRE las dos columnas de dinero: la que no aplica
 *     trae un "$0" literal ("$45.990  $0" es un cargo, "$0  $4.210" un abono).
 *   - Montos alineados a la DERECHA en fuente proporcional de 9 pt: borde
 *     derecho en x=415,4 (cargos), x=491,0 (abonos) y x=561,2 (saldo). Un
 *     dígito o "$" mide 5 pt y un punto 2,5 pt.
 *   - Período con mes abreviado en español: "01-Nov-2026 - 30-Nov-2026".
 *
 * Los números cuadran: saldo anterior 1.500.000, cargos 11.602.247, abonos
 * 13.199.888, saldo final 3.097.641.
 *
 * Uso: `pnpm exec tsx test/fixtures/pdf/generar-itau-cartola-test.ts`
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

interface TokenPdf {
  readonly str: string;
  readonly x: number;
  readonly y: number;
}

function t(str: string, x: number, y: number): TokenPdf {
  return { str, x, y };
}

const BORDE_DERECHO = { cargo: 415.4, abono: 491.0, saldo: 561.2 } as const;

/** Ancho en puntos de un monto en Helvetica 9 pt. */
function ancho(monto: string): number {
  let total = 0;
  for (const caracter of monto) {
    total += caracter === '.' ? 2.5 : 5;
  }
  return total;
}

function alineadoDerecha(
  monto: string,
  columna: keyof typeof BORDE_DERECHO,
  y: number,
): TokenPdf {
  return t(monto, BORDE_DERECHO[columna] - ancho(monto), y);
}

function encabezadoTabla(y: number): TokenPdf[] {
  return [
    t('Fecha', 40.0, y),
    t('Nº Operación', 99.4, y),
    t('Movimientos', 175.0, y),
    t('Cargos', 369.4, y),
    t('Abonos', 423.4, y),
    t('Saldo', 499.0, y),
  ];
}

function movimiento(
  y: number,
  fecha: string,
  operacion: string,
  descripcion: string,
  cargo: string,
  abono: string,
  saldo: string,
): TokenPdf[] {
  return [
    t(fecha, 40.0, y),
    t(operacion, 99.4, y),
    t(descripcion, 175.0, y),
    alineadoDerecha(cargo, 'cargo', y),
    alineadoDerecha(abono, 'abono', y),
    alineadoDerecha(saldo, 'saldo', y),
  ];
}

function pie(pagina: number): TokenPdf[] {
  return [
    t(`Página ${pagina}`, 568.4, 37.2),
    t('(600) 000 0000', 197.0, 6.1),
    t('Itaú Phone y Emergencias Bancarias', 253.4, 6.1),
  ];
}

const pagina1: TokenPdf[] = [
  ...pie(1),
  t('Cartola Histórica Cuenta corriente', 36.0, 699.7),
  t('Nombre', 36.0, 677.9),
  t(': Cliente Ficticio Ejemplo', 117.0, 677.9),
  t('Dirección', 36.0, 663.1),
  t(': Calle Ficticia 123', 117.0, 663.1),
  t('Número de cuenta', 306.0, 663.1),
  t(': 123456789', 397.8, 663.1),
  t('Comuna', 36.0, 648.3),
  t(': Comuna Ficticia', 117.0, 648.3),
  t('Estado Número', 306.0, 648.3),
  t(': 7', 397.8, 648.3),
  t('Ciudad', 36.0, 633.5),
  t(': Ciudad Ficticia', 117.0, 633.5),
  t('Período', 306.0, 633.5),
  t(': 01-Nov-2026 - 30-Nov-2026', 397.8, 633.5),
  t('Código Postal', 36.0, 618.7),
  t(': 0', 117.0, 618.7),
  t('Email cliente', 306.0, 618.7),
  t(': cliente.ficticio@correo-ejemplo.cl', 397.8, 618.7),
  t('Ejecutivo', 36.0, 603.9),
  t(': Ejecutivo Ficticio Ejemplo', 117.0, 603.9),
  t('Teléfono', 306.0, 603.9),
  t(': 0000000000', 397.8, 603.9),
  t('Sucursal', 36.0, 589.1),
  t(': Sucursal Ficticia', 117.0, 589.1),
  t('Moneda', 100.7, 545.5),
  t('Monto línea de crédito', 234.5, 545.5),
  t('Monto utilizado', 437.7, 545.5),
  t('Peso chileno', 91.2, 530.7),
  t('$500.000', 266.5, 534.7),
  t('$0', 463.0, 534.7),
  t('Monto disponible', 130.0, 505.9),
  t('Fecha vencimiento', 284.5, 505.9),
  t('Saldo anterior cuenta corriente', 452.9, 505.9),
  t('$500.000', 104.5, 495.1),
  // Saldo anterior: monto sin fecha, en la zona de abonos y saldo.
  t('$1.500.000', 445.5, 495.1),
  t('Movimientos', 36.0, 467.7),
  ...encabezadoTabla(449.9),
  ...movimiento(
    417.1,
    '02/11',
    '000000000',
    'Supermercado Ficticio Ciudad C',
    '$45.990',
    '$0',
    '$1.454.010',
  ),
  ...movimiento(
    394.3,
    '02/11',
    '000000000',
    'Giro En Cajero Automatico',
    '$100.000',
    '$0',
    '$1.354.010',
  ),
  ...movimiento(
    371.5,
    '03/11',
    '600000001',
    'Transferencia A Persona Fictic',
    '$250.000',
    '$0',
    '$1.104.010',
  ),
  ...movimiento(
    348.7,
    '05/11',
    '000000000',
    'Pac Servicio Fict 100000000001',
    '$20.000',
    '$0',
    '$1.084.010',
  ),
  ...movimiento(
    325.9,
    '06/11',
    '000000000',
    'Reembolso Ficticio N 100001',
    '$0',
    '$4.210',
    '$1.088.220',
  ),
  // Cargo de 3 dígitos, sin separador de miles.
  ...movimiento(
    303.1,
    '09/11',
    '000000000',
    'Cafeteria Ficticia Ciudad C',
    '$950',
    '$0',
    '$1.087.270',
  ),
];

const pagina2: TokenPdf[] = [
  ...pie(2),
  ...encabezadoTabla(706.3),
  // Abono ancho de 8 dígitos.
  ...movimiento(
    683.5,
    '19/11',
    '000000000',
    'Pago Proveedores 900000001',
    '$0',
    '$12.345.678',
    '$13.432.948',
  ),
  // Cargo ancho de 8 dígitos.
  ...movimiento(
    660.7,
    '20/11',
    '000000000',
    'Inversion Ficticia Ejemplo',
    '$11.000.000',
    '$0',
    '$2.432.948',
  ),
  ...movimiento(
    637.9,
    '27/11',
    '000000000',
    'Remuneraciones 70000000-0',
    '$0',
    '$850.000',
    '$3.282.948',
  ),
  ...movimiento(
    615.1,
    '30/11',
    '000000000',
    'Pago Tarjeta De Credito',
    '$185.300',
    '$0',
    '$3.097.648',
  ),
  // Cargo de 1 dígito: el inicio más a la derecha posible de la columna.
  ...movimiento(
    592.3,
    '30/11',
    '000000000',
    'Comision Ficticia Ejemplo',
    '$7',
    '$0',
    '$3.097.641',
  ),
  // Resúmenes sin fecha: sus montos no son movimientos.
  t('Resumen de Movimientos', 36.0, 552.9),
  t('Cheques', 85.5, 531.1),
  t('Giros cajeros automáticos', 186.5, 531.1),
  t('Pagos productos mismo banco', 311.7, 531.1),
  t('Pago automático de cuentas', 451.5, 531.1),
  t('$0', 98.5, 520.3),
  t('$100.000', 219.7, 520.3),
  t('$185.300', 354.7, 520.3),
  t('$0', 503.5, 520.3),
  t('Impuestos', 89.0, 498.5),
  t('Otros cargos', 215.5, 498.5),
  t('Depósitos', 353.0, 498.5),
  t('Otros abonos', 480.0, 498.5),
  t('$0', 98.5, 487.7),
  t('$11.316.947', 213.5, 487.7),
  t('$0', 368.5, 487.7),
  t('$13.199.888', 478.5, 487.7),
  t('Resumen de Saldos', 36.0, 461.9),
  t('Saldo final', 68.5, 440.1),
  t('Saldo disponible', 164.5, 440.1),
  t('Saldo promedio', 274.5, 440.1),
  t('$3.097.641', 67.5, 418.3),
  t('$3.097.641', 175.5, 418.3),
  t('$2.298.820', 283.5, 418.3),
];

function escaparPdf(texto: string): string {
  return texto
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function contenidoPagina(tokens: ReadonlyArray<TokenPdf>): string {
  // Ver generar-bci-cartola-montos-grandes-test.ts: el run espaciador en
  // x=599 fuerza un salto de pluma hacia atrás antes del siguiente token
  // real, cortando la fusión de items de pdfjs sin contaminar ninguna banda.
  const lineas = tokens.map(
    (tok) =>
      `BT /F1 9 Tf 1 0 0 1 ${tok.x.toFixed(1)} ${tok.y.toFixed(1)} Tm (${escaparPdf(tok.str)}) Tj ET\n` +
      `BT /F1 9 Tf 1 0 0 1 599.0 ${tok.y.toFixed(1)} Tm ( ) Tj ET`,
  );
  return lineas.join('\n');
}

// ---------------------------------------------------------------------------
// Ensamblado del PDF (xref con offsets exactos, streams sin comprimir).
// ---------------------------------------------------------------------------

function generar(): Buffer {
  const paginas = [pagina1, pagina2];
  // Objetos: 1 catálogo, 2 pages, 3 fuente, y por página un par page+contents.
  const idsPagina = paginas.map((_, i) => 4 + i * 2);
  const objetos: string[] = [];
  objetos.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objetos.push(
    `2 0 obj\n<< /Type /Pages /Kids [${idsPagina.map((id) => `${id} 0 R`).join(' ')}] /Count ${paginas.length} >>\nendobj\n`,
  );
  objetos.push(
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
  );
  paginas.forEach((pagina, i) => {
    const idPagina = idsPagina[i];
    const idContenido = idPagina + 1;
    objetos.push(
      `${idPagina} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${idContenido} 0 R /Resources << /Font << /F1 3 0 R >> >> >>\nendobj\n`,
    );
    const stream = contenidoPagina(pagina);
    const largo = Buffer.byteLength(stream, 'latin1');
    objetos.push(
      `${idContenido} 0 obj\n<< /Length ${largo} >>\nstream\n${stream}\nendstream\nendobj\n`,
    );
  });

  let cuerpo = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (const objeto of objetos) {
    offsets.push(Buffer.byteLength(cuerpo, 'latin1'));
    cuerpo += objeto;
  }
  const inicioXref = Buffer.byteLength(cuerpo, 'latin1');
  let xref = `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    xref += `${offset.toString().padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`;
  return Buffer.from(cuerpo + xref + trailer, 'latin1');
}

const destino = join(__dirname, 'itau-cartola-test.pdf');
writeFileSync(destino, generar());

console.log(`fixture generado: ${destino}`);
