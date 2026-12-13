/**
 * Genera `tarjeta-credito-test.pdf`: la primera página de un estado de cuenta
 * de tarjeta de crédito, SINTÉTICA. Ningún dato corresponde a una persona,
 * tarjeta o cuenta real.
 *
 * Los textos de encabezado replican el formato estándar que comparten los
 * estados de cuenta reales de Banco de Chile, Santander y BCI (revisados el
 * 2026-12-12, fuera de este repo): el título "ESTADO DE CUENTA ... DE TARJETA
 * DE CRÉDITO" como un solo token, más "CUPO TOTAL", "CAE" y "PAGAR HASTA".
 * Solo importa la página 1: es la única que lee la detección.
 *
 * Uso: `pnpm exec tsx test/fixtures/pdf/generar-tarjeta-credito-test.ts`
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

const pagina1: TokenPdf[] = [
  t('1 de 1', 400.0, 770.0),
  t('ESTADO DE CUENTA NACIONAL DE TARJETA DE CRÉDITO', 180.0, 750.0),
  t('NOMBRE DEL TITULAR', 20.0, 730.0),
  t('PERSONA DE PRUEBA', 160.0, 730.0),
  t('N° DE TARJETA DE CRÉDITO', 20.0, 718.0),
  t('XXXX XXXX XXXX 0000', 160.0, 718.0),
  t('FECHA ESTADO DE CUENTA', 20.0, 706.0),
  t('15/11/2026', 160.0, 706.0),
  t('I. INFORMACIÓN GENERAL', 20.0, 680.0),
  t('CUPO TOTAL', 200.0, 668.0),
  t('CUPO UTILIZADO', 290.0, 668.0),
  t('CUPO DISPONIBLE', 380.0, 668.0),
  t('CUPO TOTAL', 20.0, 656.0),
  t('$ 1.000.000', 200.0, 656.0),
  t('$ 0', 290.0, 656.0),
  t('$ 1.000.000', 380.0, 656.0),
  t('TASA INTERÉS VIGENTE', 20.0, 640.0),
  t('2,50 %', 200.0, 640.0),
  t('CAE', 20.0, 628.0),
  t('40,00 %', 200.0, 628.0),
  t('PERÍODO FACTURADO', 380.0, 612.0),
  t('16/10/2026 15/11/2026', 470.0, 612.0),
  t('PAGAR HASTA', 380.0, 600.0),
  t('01/12/2026', 470.0, 600.0),
  t('II. DETALLE', 20.0, 580.0),
  t('2. PERÍODO ACTUAL', 20.0, 568.0),
  t('20/10/26', 60.0, 556.0),
  t('COMERCIO DE PRUEBA', 120.0, 556.0),
  t('$ 12.990', 400.0, 556.0),
];

function escaparPdf(texto: string): string {
  return texto
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function contenidoPagina(tokens: ReadonlyArray<TokenPdf>): string {
  // Ver generar-bci-cartola-montos-grandes-test.ts: el run espaciador en
  // x=599 corta la fusión de items de pdfjs entre tokens de la misma línea.
  const lineas = tokens.map(
    (tok) =>
      `BT /F1 9 Tf 1 0 0 1 ${tok.x.toFixed(1)} ${tok.y.toFixed(1)} Tm (${escaparPdf(tok.str)}) Tj ET\n` +
      `BT /F1 9 Tf 1 0 0 1 599.0 ${tok.y.toFixed(1)} Tm ( ) Tj ET`,
  );
  return lineas.join('\n');
}

// ---------------------------------------------------------------------------
// Ensamblado del PDF (xref con offsets exactos, stream sin comprimir).
// ---------------------------------------------------------------------------

function generar(): Buffer {
  const stream = contenidoPagina(pagina1);
  const objetos = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [4 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    '4 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 5 0 R /Resources << /Font << /F1 3 0 R >> >> >>\nendobj\n',
    `5 0 obj\n<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream\nendobj\n`,
  ];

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

const destino = join(__dirname, 'tarjeta-credito-test.pdf');
writeFileSync(destino, generar());

console.log(`fixture generado: ${destino}`);
