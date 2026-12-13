/**
 * Rule 4 (REQ rule 4): an own-account transfer is a charge in one account and
 * a credit for the same amount in ANOTHER account of the same user, at most
 * three calendar days apart. This file is the single source of those criteria:
 * the suggestions and the confirmation both go through `motivoNoTraspaso`.
 */

/** Maximum distance in calendar days between the charge and the credit. */
export const TOLERANCIA_TRASPASO_DIAS = 3;

const MS_POR_DIA = 86_400_000;

/** The facts of a movement the pairing needs; the repository loads them already scoped to one user. */
export interface FilaTraspaso {
  readonly id: string;
  readonly cuentaId: string;
  readonly fecha: Date;
  readonly cargo: bigint;
  readonly abono: bigint;
  readonly ignorado: boolean;
  readonly sobregiro: boolean;
  /** True when the movement is already one side of a confirmed transfer. */
  readonly enTraspaso: boolean;
}

export interface ParTraspaso<T extends FilaTraspaso = FilaTraspaso> {
  readonly cargo: T;
  readonly abono: T;
}

export interface ParDescartado {
  readonly cargoId: string;
  readonly abonoId: string;
}

/**
 * Why two rows cannot form a transfer: one of them already belongs to a
 * confirmed transfer, or they simply do not meet the criteria.
 */
export type MotivoNoTraspaso = 'YA_EN_TRASPASO' | 'NO_COINCIDEN';

function diaUtc(fecha: Date): number {
  return Math.floor(fecha.getTime() / MS_POR_DIA);
}

/** `null` when `cargo` and `abono` can be confirmed as a transfer. */
export function motivoNoTraspaso(
  cargo: FilaTraspaso,
  abono: FilaTraspaso,
): MotivoNoTraspaso | null {
  if (cargo.enTraspaso || abono.enTraspaso) return 'YA_EN_TRASPASO';

  const esCargo = cargo.cargo > 0n && cargo.abono === 0n;
  const esAbono = abono.abono > 0n && abono.cargo === 0n;
  const mismaCuenta = cargo.cuentaId === abono.cuentaId;
  const distanciaDias = Math.abs(diaUtc(cargo.fecha) - diaUtc(abono.fecha));
  const excluida =
    cargo.ignorado || cargo.sobregiro || abono.ignorado || abono.sobregiro;

  const coinciden =
    esCargo &&
    esAbono &&
    cargo.cargo === abono.abono &&
    !mismaCuenta &&
    distanciaDias <= TOLERANCIA_TRASPASO_DIAS &&
    !excluida;
  return coinciden ? null : 'NO_COINCIDEN';
}

function claveDescartado(cargoId: string, abonoId: string): string {
  return `${cargoId}|${abonoId}`;
}

/**
 * The suggested pairs of a period: every valid pair with at least one row in
 * `idsEnPeriodo`, minus the discarded ones. A movement appears in at most one
 * suggestion: pairs are taken greedily by smallest date gap, then charge date,
 * then ids.
 */
export function sugerirTraspasos<T extends FilaTraspaso>(
  filas: ReadonlyArray<T>,
  descartados: ReadonlyArray<ParDescartado>,
  idsEnPeriodo: ReadonlySet<string>,
): ReadonlyArray<ParTraspaso<T>> {
  const rechazados = new Set(
    descartados.map((d) => claveDescartado(d.cargoId, d.abonoId)),
  );
  const cargos = filas.filter((f) => f.cargo > 0n && f.abono === 0n);
  const abonos = filas.filter((f) => f.abono > 0n && f.cargo === 0n);

  const candidatos: Array<ParTraspaso<T> & { distancia: number }> = [];
  for (const c of cargos) {
    for (const a of abonos) {
      const enPeriodo = idsEnPeriodo.has(c.id) || idsEnPeriodo.has(a.id);
      if (
        enPeriodo &&
        !rechazados.has(claveDescartado(c.id, a.id)) &&
        motivoNoTraspaso(c, a) === null
      ) {
        candidatos.push({
          cargo: c,
          abono: a,
          distancia: Math.abs(diaUtc(c.fecha) - diaUtc(a.fecha)),
        });
      }
    }
  }

  candidatos.sort(
    (x, y) =>
      x.distancia - y.distancia ||
      x.cargo.fecha.getTime() - y.cargo.fecha.getTime() ||
      x.cargo.id.localeCompare(y.cargo.id) ||
      x.abono.id.localeCompare(y.abono.id),
  );

  const usados = new Set<string>();
  const elegidos: Array<ParTraspaso<T>> = [];
  for (const { cargo, abono } of candidatos) {
    if (usados.has(cargo.id) || usados.has(abono.id)) continue;
    usados.add(cargo.id);
    usados.add(abono.id);
    elegidos.push({ cargo, abono });
  }
  return elegidos;
}
