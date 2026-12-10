# Mark a movement as ignored (#158, MOV-04)

Objective: a person can mark and unmark a movement as ignored; it stays visible with a mark and no longer counts in totals or percentages.
Branch: `feat/movimiento-ignorado`. Delivery: one PR to `main` (`single-pr`); the migration is applied to Supabase before merging (it adds a column). Test runners: `pnpm api test` (vitest unit), `pnpm api test:integration` and `pnpm api test:e2e` (local Docker DB).

## Specs

- S1. MOV-04, verbatim: "Un movimiento ignorado no cuenta en los porcentajes, pero sigue visible con una marca. Eliminar es otra cosa y tiene su propia regla (MOV-09)".
- S2. Persistence: column `ignorado BOOLEAN NOT NULL DEFAULT false` on `Transaccion`, in an additive migration (same pattern as `clasificacionManual`). Not encrypted (ADR-009 covers only `descripcion`, `numeroCuenta`, `email`).
- S3. Endpoint `PATCH /api/transacciones/{id}/ignorado` with body `{ "ignorado": true|false }`, behind the session middleware. Isolation in the WHERE (`account: { userId }`); a movement that does not exist or is not the caller's answers `404` with the same message as reclassification. A body without a boolean `ignorado` answers `400`. Additive change to `apps/api/openapi.json` (ADR-005). Any movement can be ignored, imported or manual.
- S4. An ignored movement does not count in: `/api/resumen` totals and percentages and the semáforo, the annual summary, the bucket detail subtotals and header, the income total, and the count of movements in «Desconocido».
- S5. An ignored income no longer adds to the detected income that is the base of the percentages when no income is declared. With a declared income, ignoring an income changes nothing. (L3)
- S6. The movement lists (month list, bucket detail, income detail) still return ignored movements, flagged with `ignorado: true`; every other movement carries `ignorado: false`.
- S7. A month whose only movements are ignored still counts as a month with data.
- S8. The flag is kept when the movement is reclassified, when patterns are re-evaluated and when anonymous accounts are merged.
- S9. Out of scope: the sobregiro rule (#142) decides its own marking.

## Tasks

- [x] T1 (S2, S3, S8) migration, schema, mark/unmark endpoint with use case, port, Prisma adapter, openapi, unit tests and an isolation integration test. Route: inline (no Writer trigger reason: one unit, the read paths depend on its column). Risk: item 1 (migration), item 2 (per-user isolation of a new write). Commit: feat(api) mark endpoint in `git log`.
- [x] T2 (S4-S7) read paths exclude ignored rows from sums and expose `ignorado` in the lists, with domain/use-case tests and integration coverage. Route: inline, depends on T1. Commits: feat(api) read paths and chore(clients) in `git log`.
- [ ] T3 (S1-S9) docs (screen catalog gap 22), independent verifier, PR. Route: inline + delegated verifier (Verification trigger: items 1 and 2).

## Log

- L1 (2026-12-10, user): "sigamos con el siguiente issue". I recommended #158; answer: "si".
- L2 (2026-12-10) Design proposed after mapping the API: column + `PATCH /api/transacciones/{id}/ignorado`, excluded from every total listed in S4, visible and flagged in lists, month with only ignored movements still has data, any movement can be ignored, flag kept on reclassify/re-evaluate/merge, sobregiro out of scope. No objection raised.
- L3 (2026-12-10, user) Question: "¿Un ingreso ignorado deja de sumar al ingreso detectado, que es la base de los porcentajes?" Answer: "si".
- L4 (2026-12-10) T1 done. RED observed (missing module, `registrarMarcarIgnorado is not a function`), then GREEN: unit suite 351 files / 4049 tests passed, `tsc`, `lint:ci` (0 errors) and `openapi:check` pass. `test/marcar-ignorado.int-spec.ts` (isolation, unmark, S8 reclassify keeps the flag) was not run locally: `apps/api/.env.test` does not exist and `.env*` files cannot be written by the agent; it runs in CI (ephemeral DB).
- L5 (2026-12-10) T2 written. RED observed on 4 new unit tests (grouping subtotal, bucket detail total, income total), then GREEN; unit 4053 passed, `tsc`, `lint:ci`, `openapi:check` pass. SQL sums filter `ignorado: false` in `prisma-resumen-mes` (also the detected income base, S5), `prisma-resumen-anual` and the «Desconocido» count of `prisma-lectura-mes`. The list DTOs and schemas carry `ignorado`. DB-level coverage added to `test/marcar-ignorado.int-spec.ts` (runs in CI). The contract change made the iOS and Android generated clients stale (CI checks them): both regenerated, and three app JSON fixtures got `"ignorado":false`. S8 checked by reading: account merge and pattern re-evaluation update rows in place. Known edge case, not fixed: when a merge drops a duplicate from the absorbed account, that copy's flag is lost. `openspec/specs/movimientos.md` covers manual deletion only, so it is not touched; the catalog closes gap 22.
- L6 (2026-12-10) App checks with the regenerated clients: Android `./gradlew testDebugUnitTest` exit 0; iOS `xcodebuild test -only-testing:MirachTests` TEST SUCCEEDED.
- L7 (2026-12-10) Independent verifier (read-only, sonnet): PASS on S1-S9, no blockers; it reran `openapi:check`, `tsc` and the unit suite (4053 passed). Its two coverage notes were closed: the int spec now also asserts the Deseos sums and `totalDesconocidoGustos` skip ignored rows. Pending: push, PR, applying the migration to Supabase before merging, and the int spec's first real run in CI.
- L8 (2026-12-10, user): "aplica la migración en Supabase". Applied to the Supabase project `mirach` by SQL in one transaction (same procedure as monetizacion-plus L32): `ALTER TABLE "Transaccion" ADD COLUMN "ignorado" ...` plus a `_prisma_migrations` row with checksum `77d554f0…83d8` (sha256 of the file; the convention was checked against the two previous rows). Verified: column boolean, NOT NULL, default false; 398 rows, 0 ignored.
- L9 (2026-12-10) First CI run of #353: integration 46/46 files passed (the new int spec included); e2e failed on 2 exact-key asserts of the transaction shape (`bucket-detalle-mes`, `ingresos-mes`), the same shape change as the unit specs. Both now list `ignorado` and assert it is `false`.
