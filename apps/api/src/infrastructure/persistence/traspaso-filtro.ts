import type { Prisma } from '@prisma/client';

/**
 * Rule 4: rows that are NOT one side of a confirmed own-account transfer.
 * Every read path that sums money spreads this into its `where`, so a transfer
 * counts as neither income nor expense. The link lives in the `Traspaso`
 * relation, so there is no flag to go stale.
 */
export const SIN_TRASPASO = {
  traspasoComoCargo: null,
  traspasoComoAbono: null,
} satisfies Prisma.TransaccionWhereInput;

/** Selects the relation ids needed to derive `traspaso` on a listed row. */
export const SELECT_TRASPASO = {
  traspasoComoCargo: { select: { id: true } },
  traspasoComoAbono: { select: { id: true } },
} satisfies Prisma.TransaccionSelect;

/** True when the row is the charge or the credit of a confirmed transfer. */
export function enTraspaso(row: {
  traspasoComoCargo: unknown;
  traspasoComoAbono: unknown;
}): boolean {
  return row.traspasoComoCargo !== null || row.traspasoComoAbono !== null;
}
