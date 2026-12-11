# Overdraft credits stay out of the calculation (#142, rule 15 only)

Objective: an automatic credit from the overdraft line is neither income nor expense; it stays visible with a mark and counts in no total.
Branch: `feat/sobregiro`. Delivery: one PR to `main` (`single-pr`); the migration is applied to Supabase before merging (it adds a column), the backfill runs after the deploy. Test runners: `pnpm api test` (vitest unit), `pnpm api test:integration` and `pnpm api test:e2e` (CI only: no local `.env.test`).

## Specs

- S1. Rule 15, verbatim: "Un sobregiro (abono automático de la línea de crédito) queda fuera del cálculo: no es ingreso ni gasto, porque es deuda que entra. Se muestra marcado en la lista. Lo que se paga después de la línea cuenta como Pago de deudas".
- S2. Detection (L3, no real glosa is known): a movement is an overdraft credit when it is a credit (abono > 0, cargo = 0) and its description contains `sobregiro` or `linea de credito`, ignoring case and accents. Charges are untouched: payments and commissions keep going to Pago de deudas through the catalog.
- S3. Persistence: column `sobregiro BOOLEAN NOT NULL DEFAULT false` on `Transaccion`, additive migration. Set once when an imported movement is persisted (description and amounts never change afterwards). Manual movements are never marked.
- S4. An overdraft credit counts in no total: `/api/resumen` sums, percentages and semáforo, the detected income base, the annual summary, the bucket detail and the income total. Same read paths as `ignorado` (odd/tasks/movimiento-ignorado.md S4-S5).
- S5. The movement lists (month list, bucket detail, income detail, CSV export) return it with `sobregiro: true`; every other movement carries `sobregiro: false`. Additive change to `apps/api/openapi.json`, clients regenerated.
- S6. Stored rows: a backfill script decrypts descriptions and marks existing overdraft credits, with a dry-run mode.
- S7. Out of scope: rules 4 and 5 (own transfers, refunds) stay in #142; the app screens are #139.

## Tasks

- [x] T1 (S2, S3) domain rule, migration, schema, mapper sets the flag at ingest, unit tests. Route: inline. Risk: item 1 (migration). Commit: 0134afdc.
- [x] T2 (S4, S5) read paths skip overdraft credits, lists and CSV expose the flag, openapi, client regeneration. Route: inline, depends on T1. Commits: feat(api) read paths and chore(clients) in `git log`.
- [x] T3 (S6) backfill script with dry-run and its unit test. Route: inline. Risk: item 1 (changes stored data). Commit: feat(api) backfill in `git log`.
- [ ] T4 (S1-S7) docs, independent verifier, PR. Route: inline + delegated verifier (items 1). Docs and verifier done (commit 19652b52); pending: push, PR, migration in Supabase, backfill after deploy.

## Log

- L1 (2026-12-10, user): "sigamos con el siguiente issue". I picked #142 because #139's remaining overdraft half depends on it.
- L2 (2026-12-10, user) Scope question for #142; answer: "Solo sobregiros (Recommended)".
- L3 (2026-12-10) Mapping found no real overdraft-credit glosa for any bank; today such a credit counts as Ingreso because the Ingreso rule runs before the catalog. Proposed detection `sobregiro` / `linea de credito` on credits only. User: "no tengo, usa tu propuesta".
- L4 (2026-12-10) T1 done. RED observed (`Transaccion.esSobregiro is not a function`, 6 tests), then GREEN. The only insert path for imported rows is `PrismaIngestaRepository.persistirProcesada` through `aPersistencia`; manual movements use their own `create` and are never marked.
- L5 (2026-12-10) T2 done. RED on the income total test, then GREEN: unit 354 files / 4093 tests, `tsc`, `lint:ci`, `openapi:check`. Sums skip `sobregiro` in `prisma-resumen-mes` (also the detected income base), `prisma-resumen-anual` and the income total of `obtener-ingresos-mes`. The flag is exposed in the month list, `GET /api/buckets/:bucket`, the income detail and the CSV (new last column `Sobregiro`). Not touched: `bucket-detalle-mes` and `lectura-mes`, which only read spending (charges), where an overdraft credit never lands. `test/sobregiro.int-spec.ts` covers persistence, both sums and the list (runs in CI only). Clients regenerated; iOS `IngresosAPITests` fixture got `"sobregiro":false`. Android `testDebugUnitTest` exit 0; iOS `MirachTests` 1046 passed.
- L6 (2026-12-10) T3 done. RED (module missing), then GREEN: `prisma/backfill-sobregiro.ts` reads only imported credits not yet marked, decrypts them, applies `Transaccion.esSobregiro` and marks with `updateMany`; `--dry-run` writes nothing; idempotent; production needs `CONFIRM_PROD_BACKFILL=regla-15-sobregiro`. Spec `backfill-sobregiro.spec.ts` (4 tests, real AES-GCM). Runs after the deploy, dry-run first.
- L7 (2026-12-11) Independent verifier (read-only, sonnet): PASS on S1-S7, no blockers; reran `tsc`, `lint:ci` (0 errors), `openapi:check` and the unit suite (4097 passed). DB-level paths verified by reading (int spec runs in CI). Notes, not defects: detection is broad on purpose and misses glosas like "Linea Cred." or "Sobre giro" (L3); `listar-periodos-con-datos` may list a month with only overdraft credits (cosmetic). Parent spot check: `openapi:check` up to date. Review assess: risk high (item 1 escalated), but receipt-driven development is off (global), so no native review. Authored size ~770 lines without generated files; delivery stays `single-pr` like movimiento-ignorado.
- L8 (2026-12-11, user): "si" to push and PR. PR #358 opened (base main, `Refs #142`, no closing keyword).
- L9 (2026-12-11, user): "aplica la migración en Supabase". Applied to the Supabase project `mirach` by SQL in one transaction (same procedure as movimiento-ignorado L8): `ALTER TABLE "Transaccion" ADD COLUMN "sobregiro" ...` plus a `_prisma_migrations` row with checksum `d956b67e…5785` (sha256 of the file; the previous row's checksum matches its file, so the convention holds). Verified: column boolean, NOT NULL, default false; 398 rows, 0 marked. Pending: CI, merge, backfill after the deploy.
