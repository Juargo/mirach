import type { MovimientoMesRow } from '../../../application/ports/movimientos-mes.port';
import { Bucket } from '../../../domain/value-objects/bucket';

/**
 * CSV export of the user's movements (PRI-04, #327).
 *
 * Built for a spreadsheet opened with a double click in Spanish (Chile):
 * UTF-8 with BOM so accents survive, `;` as separator because `,` is the
 * decimal mark there, and CRLF line ends (RFC 4180). The account number and
 * type are never written (ADR-009: only what the user needs to read).
 */

const BOM = '﻿';
const SEPARADOR = ';';
const FIN_DE_LINEA = '\r\n';

const ENCABEZADO = [
  'Fecha',
  'Descripción',
  'Monto',
  'Bloque',
  'Categoría',
  'Origen',
  'Ignorado',
  'Sobregiro',
  'Traspaso',
] as const;

/** The 30% bucket is `Deseos` in the API and «Gustos» for the user. */
const BLOQUE_VISIBLE: Readonly<Record<Bucket, string>> = {
  [Bucket.Necesidades]: 'Necesidades',
  [Bucket.Deseos]: 'Gustos',
  [Bucket.Ahorro]: 'Ahorro',
  [Bucket.Ingreso]: 'Ingreso',
};

/** A cell starting with one of these runs as a formula in a spreadsheet. */
const INICIO_DE_FORMULA = /^[=+\-@\t\r]/u;
const REQUIERE_COMILLAS = /[;"\r\n]/u;

/**
 * Text written by people or banks: neutralizes a formula with a leading `'`
 * (OWASP CSV injection) and then quotes the field when it holds a separator,
 * a quote or a line break.
 */
function texto(valor: string): string {
  const seguro = INICIO_DE_FORMULA.test(valor) ? `'${valor}` : valor;
  return REQUIERE_COMILLAS.test(seguro)
    ? `"${seguro.replace(/"/gu, '""')}"`
    : seguro;
}

function linea(fila: MovimientoMesRow): string {
  return [
    fila.fecha.toISOString().slice(0, 10),
    texto(fila.descripcion),
    // Exact BigInt arithmetic: a debit is negative. Never a text field, so a
    // leading minus is not neutralized.
    (fila.abono - fila.cargo).toString(),
    BLOQUE_VISIBLE[fila.bucket],
    texto(fila.categoria?.nombre ?? ''),
    texto(fila.banco || 'Manual'),
    fila.ignorado ? 'Sí' : 'No',
    fila.sobregiro ? 'Sí' : 'No',
    fila.traspaso ? 'Sí' : 'No',
  ].join(SEPARADOR);
}

export function aCsvMovimientos(
  filas: ReadonlyArray<MovimientoMesRow>,
): string {
  const lineas = [ENCABEZADO.join(SEPARADOR), ...filas.map(linea)];
  return `${BOM}${lineas.join(FIN_DE_LINEA)}${FIN_DE_LINEA}`;
}

/** `mirach-movimientos-YYYY-MM-DD.csv`, with the UTC date of the export. */
export function nombreArchivoExportacion(ahora: Date): string {
  return `mirach-movimientos-${ahora.toISOString().slice(0, 10)}.csv`;
}
