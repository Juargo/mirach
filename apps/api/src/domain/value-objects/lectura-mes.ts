import { Bucket } from './bucket';
import { BucketSlice, ResumenMes, porcentajeBasisPoints } from './resumen-mes';

// ──────────────────────────────────────────────────────────────────────────────
// Issue #326: LecturaMes — what the home screen says about a month beyond its
// 50/30/20 figures: what is left unspent and the phrase of the month (VIS-03,
// VIS-17). Money-critical (ADR-010): bigint only, no float / Math.* / Number.
//
// The phrase is worded here, in money, because people read an amount in pesos
// without doing any arithmetic. The block states (rule 9) stay in points.
// ──────────────────────────────────────────────────────────────────────────────

/** The phrase of the month and the figures behind it. */
export interface FraseMes {
  readonly texto: string;
  /** Block the phrase is about; null when the month is Bien. */
  readonly bloque: Bucket | null;
  /** How far that block is from its goal, in pesos. */
  readonly monto: bigint | null;
  /** Part of `monto` that sits in "Desconocido" (VIS-17); null when none. */
  readonly montoDesconocido: bigint | null;
  /** The same deviation in basis points of the income base. */
  readonly desvioBp: bigint | null;
  /** Part of `desvioBp` that comes from "Desconocido"; null when none. */
  readonly desvioDesconocidoBp: bigint | null;
}

export interface LecturaMes {
  /** Income base minus the three blocks, never negative; null when sinIngreso. */
  readonly sinGastar: bigint | null;
  /** null when sinIngreso: without a base there is nothing to compare. */
  readonly frase: FraseMes | null;
}

const FRASE_BIEN = 'Vas dentro de lo que te propusiste en todo.';

/** `80000n` → `$80.000`: Chilean pesos, dot as thousands separator. */
export function formatearPesos(monto: bigint): string {
  return `$${monto.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

/**
 * Distance in pesos between a block and its goal, in its unfavorable
 * direction. The goal amount is rounded against the person (down for a spend
 * block, up for Ahorro) so a block that rule 9 puts off its goal always reads
 * at least $1.
 */
function montoDesvio(slice: BucketSlice, ingreso: bigint): bigint {
  const metaPorDiezMil = ingreso * slice.metaBp;
  const metaHaciaAbajo = metaPorDiezMil / 10000n;
  if (slice.bucket !== Bucket.Ahorro) return slice.total - metaHaciaAbajo;
  const metaHaciaArriba =
    metaPorDiezMil % 10000n === 0n ? metaHaciaAbajo : metaHaciaAbajo + 1n;
  return metaHaciaArriba - slice.total;
}

function menor(a: bigint, b: bigint): bigint {
  return a < b ? a : b;
}

function absoluto(valor: bigint): bigint {
  return valor < 0n ? -valor : valor;
}

function redactar(
  bloque: Bucket,
  monto: bigint,
  montoDesconocido: bigint | null,
): string {
  if (bloque === Bucket.Ahorro) {
    return `Ahorraste ${formatearPesos(monto)} menos de lo que te propusiste.`;
  }
  const nombre = bloque === Bucket.Necesidades ? 'necesidades' : 'gustos';
  const base = `Gastaste ${formatearPesos(monto)} más de lo que te propusiste en ${nombre}.`;
  return montoDesconocido === null
    ? base
    : `${base} ${formatearPesos(montoDesconocido)} son movimientos sin clasificar.`;
}

/**
 * calcularLecturaMes — the reading of one month.
 *
 * `totalDesconocidoGustos` is the spend of the period that sits in the
 * "Desconocido" of Gustos (rule 14: it counts as Gustos).
 *
 * The phrase is about the block that defines the month state (VIS-11). When
 * several are tied at the worst state it takes the one furthest in pesos, and
 * a further tie follows the order of `resumen.buckets`.
 */
export function calcularLecturaMes(
  resumen: ResumenMes,
  totalDesconocidoGustos: bigint,
): LecturaMes {
  if (resumen.sinIngreso) return { sinGastar: null, frase: null };

  const ingreso = resumen.totalIngreso;
  const gastado = resumen.buckets.reduce((suma, b) => suma + b.total, 0n);
  const sinGastar = ingreso > gastado ? ingreso - gastado : 0n;

  let elegido: { slice: BucketSlice; monto: bigint } | null = null;
  for (const slice of resumen.buckets) {
    if (!resumen.bloquesEstadoMes.includes(slice.bucket)) continue;
    const monto = montoDesvio(slice, ingreso);
    if (elegido === null || monto > elegido.monto) elegido = { slice, monto };
  }

  if (elegido === null) {
    return {
      sinGastar,
      frase: {
        texto: FRASE_BIEN,
        bloque: null,
        monto: null,
        montoDesconocido: null,
        desvioBp: null,
        desvioDesconocidoBp: null,
      },
    };
  }

  const { slice, monto } = elegido;
  // porcentajeBp is never null here: the month has an income base.
  const desvioBp = absoluto(
    (slice.porcentajeBp ?? slice.metaBp) - slice.metaBp,
  );
  const conDesconocido =
    slice.bucket === Bucket.Deseos && totalDesconocidoGustos > 0n;
  const montoDesconocido = conDesconocido
    ? menor(monto, totalDesconocidoGustos)
    : null;
  const desvioDesconocidoBp = conDesconocido
    ? menor(
        desvioBp,
        porcentajeBasisPoints(totalDesconocidoGustos, ingreso) ?? 0n,
      )
    : null;

  return {
    sinGastar,
    frase: {
      texto: redactar(slice.bucket, monto, montoDesconocido),
      bloque: slice.bucket,
      monto,
      montoDesconocido,
      desvioBp,
      desvioDesconocidoBp,
    },
  };
}
