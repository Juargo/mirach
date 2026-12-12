import {
  IResumenMesReader,
  BucketSumRow,
} from '../../application/ports/resumen-mes.port';
import { Bucket } from '../../domain/value-objects/bucket';
import { PeriodoMes } from '../../domain/value-objects/periodo-mes';
import { filtroFechaPeriodo } from './periodo-filtro';
import type { PrismaClient } from '@prisma/client';
import { resolverBucket } from './bucket-ids';
import { SIN_TRASPASO } from './traspaso-filtro';

/**
 * PrismaResumenMesRepository — aggregation repository for the 50/30/20 breakdown.
 *
 * Implements IResumenMesReader. Uses Prisma groupBy to sum cargo/abono per
 * bucket, plus a second scoped groupBy to count cargo-only rows (US-045
 * D-05), both batched in one `$transaction` array-form call (one snapshot
 * for both queries). Folds bucketId=null AND any unrecognized bucketId
 * (integrity anomaly — `Bucket.SinCategoria` no longer exists in the domain,
 * issue #778 tramo 5b) into `Bucket.Deseos` via `resolverBucket` (see its
 * docblock in bucket-ids.ts).
 * `Object.values(Bucket)` below now enumerates exactly the 4 real buckets,
 * so every row — however it folds — lands in one of those 4 accumulator
 * slots (SC-03: within EACH slot, sums/counts still ADD across every
 * matching row, never overwrite).
 *
 * User isolation is structural: `account: { userId }` in the WHERE clause.
 * Amounts stay BigInt; no number, no float here. `cantidadCargos` is a plain
 * `number` — a row count, not money (D-03).
 *
 * Depende de `PrismaClient` (base), no de `PrismaService` (artefacto Nest) — así
 * el composition root de Express le pasa un cliente plano (ADR-028).
 */
export class PrismaResumenMesRepository implements IResumenMesReader {
  constructor(private readonly prisma: PrismaClient) {}

  async sumarPorBucket(
    userId: string,
    periodo: PeriodoMes,
  ): Promise<ReadonlyArray<BucketSumRow>> {
    // ONE where object, built once and reused via spread below — the two
    // queries MUST never diverge on user isolation or period bounds.
    const where = {
      account: { userId }, // USER ISOLATION — structural
      ...filtroFechaPeriodo(periodo), // half-open [desde, hasta), income window (#111)
      ignorado: false, // MOV-04: an ignored movement counts in no total, income included
      sobregiro: false, // rule 15: an overdraft credit is debt, not income
      ...SIN_TRASPASO, // rule 4: an own-account transfer is neither income nor expense
    };

    // Two aggregations: `cargo: { gt: 0n }` is added ONLY to the count
    // query's where. Adding it to the sums query would silently drop
    // uncategorized abono rows from totalAbono — the income base for the
    // whole 50/30/20 calculation (US-045 R-2, proven by SC-10).
    //
    // `prisma.$transaction([groupBy, groupBy])` array-form DOES type-check —
    // the earlier friction was an inline-array-literal inference issue, not
    // a fundamental incompatibility: binding each `groupBy()` call to its own
    // `const` first (below) lets TS resolve each PrismaPromise's own result
    // type before the array literal is built, so the `$transaction` tuple
    // overload resolves cleanly instead of widening both calls to an
    // incompatible intersection type. One snapshot for both queries (design
    // §7 checkpoint resolved — `Promise.all` fallback no longer needed).
    const querySuma = this.prisma.transaccion.groupBy({
      by: ['bucketId'],
      where,
      _sum: { cargo: true, abono: true },
    });
    const queryCargo = this.prisma.transaccion.groupBy({
      by: ['bucketId'],
      where: { ...where, cargo: { gt: 0n } }, // CARGOS ONLY — count scope
      _count: { _all: true },
    });
    const [gruposSuma, gruposCargo] = await this.prisma.$transaction([
      querySuma,
      queryCargo,
    ]);

    // Initialize accumulator with 0n/0 for ALL 4 buckets so empty months
    // always return a full set of rows.
    const accum = new Map<
      Bucket,
      { totalCargo: bigint; totalAbono: bigint; cantidadCargos: number }
    >(
      Object.values(Bucket).map((bucket) => [
        bucket,
        { totalCargo: 0n, totalAbono: 0n, cantidadCargos: 0 },
      ]),
    );

    for (const grupo of gruposSuma) {
      const bucket = resolverBucket(grupo.bucketId);
      const cargo = grupo._sum.cargo ?? 0n;
      const abono = grupo._sum.abono ?? 0n;

      // CRITICAL: ADD into accumulator — do NOT overwrite. Several distinct
      // physical bucketId values (or null) can fold into the SAME domain
      // bucket in one Prisma groupBy result (e.g. null AND 'bucket-deseos'
      // both fold to Deseos) and all of them must contribute to the sum.
      const current = accum.get(bucket)!;
      accum.set(bucket, {
        ...current,
        totalCargo: current.totalCargo + cargo,
        totalAbono: current.totalAbono + abono,
      });
    }

    for (const grupo of gruposCargo) {
      const bucket = resolverBucket(grupo.bucketId);

      // CRITICAL: ADD into accumulator — do NOT overwrite. Same rule as the
      // sums fold above, now applied to counts (US-045 SC-03 extended).
      const current = accum.get(bucket)!;
      accum.set(bucket, {
        ...current,
        cantidadCargos: current.cantidadCargos + grupo._count._all,
      });
    }

    // Return all 4 bucket rows (including Ingreso — use case reads Ingreso.totalAbono as base)
    return Array.from(accum.entries()).map(([bucket, sums]) => ({
      bucket,
      totalCargo: sums.totalCargo,
      totalAbono: sums.totalAbono,
      cantidadCargos: sums.cantidadCargos,
    }));
  }
}
