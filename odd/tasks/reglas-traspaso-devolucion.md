# Own transfers and refunds (#142, rules 4 and 5)

Objective: an own-account transfer is neither income nor expense once the user confirms it, and a refund subtracts from the spending of its category instead of counting as income.
Branch: `feat/reglas-traspaso-devolucion`. Delivery: `ask-on-risk`; rule 4 adds a migration, applied to Supabase before merging. Test runners: `pnpm api test` (vitest unit), `pnpm api test:integration` and `pnpm api test:e2e` (CI only: no local `.env.test`).

## Specs

- S1. Rule 4, verbatim from `docs/requisitos/requisitos-funcionales-v1.md`: "Las transferencias entre cuentas propias no son ingreso ni gasto; la app las detecta cuando un cargo y un abono tienen el mismo monto en fechas cercanas y pide confirmar". Decision (L3): "Pareo entre cuentas": a charge in one own account and a credit for the same amount in ANOTHER own account, ±3 days apart. The API suggests the pair and the user confirms (screen 25); once confirmed, neither counts. Without the second account imported, nothing is detected.
- S2. Rule 5, verbatim: "Las devoluciones y reembolsos restan del gasto de su categoría, no suman como ingreso". Decision (L4): "Reclasificar + restar": the user moves the credit to a spending category (normal reclassification, CLA-03) and the API subtracts it from that bucket's spending instead of counting it as income. No automatic detection.
- S3. Rule 5 edge case, decision (L5): "Categoría negativa": a category can go negative (e.g. −$5.000) and the excess lowers the rest of its block. A block never goes below $0.
- S4. Rule 5 read paths: the month summary, annual summary and semáforo (one assembly, `resumen-mes-assembly.ts`) and the bucket detail subtotals. Additive contract only (ADR-005).
- S5. `docs/requisitos/requisitos-funcionales-v1.md` marks rules 4 and 5 as decided with the date and these criteria.
- S6. Rule 4 rejected suggestion, decision (L7): "Se recuerda el rechazo": the API stores the rejected pair (cargoId + abonoId) and never suggests it again; each movement can still appear in a different pair.
- S8. Rule 4 technical design (parent decision, L8; not a user requirement, adjust only with a logged reason):
  - Pair criteria, one domain function as the single source: the charge row has cargo > 0 and abono = 0; the credit row has abono > 0 and cargo = 0; same amount; both accounts belong to the same user and are different accounts; dates at most 3 calendar days apart (either order); neither row is `ignorado` or `sobregiro`; neither row is already in a confirmed transfer.
  - Persistence, additive migration: table `Traspaso` (id, `cargoId` UNIQUE, `abonoId` UNIQUE, `creadoEn`; both FK to `Transaccion` with ON DELETE CASCADE) and table `TraspasoDescartado` (id, `cargoId`, `abonoId`, `creadoEn`, UNIQUE (`cargoId`, `abonoId`), FKs ON DELETE CASCADE). No boolean column on `Transaccion`: "is in a transfer" is derived from the relation, so deleting a movement can never leave a stale flag.
  - `GET /api/traspasos/sugeridos?periodo=YYYY-MM` (period resolved like the other month endpoints, with the user's `diaCorte`): pairs meeting the criteria where at least one row falls in the period, minus discarded pairs. Each movement appears in at most one suggestion: greedy by smallest date gap, then charge date, then ids. Each side returns id, fecha, descripcion, monto (string), origen (bank or 'Manual').
  - `POST /api/traspasos` body `{cargoId, abonoId}` → 201 `{id}`. 404 when either row is not the user's; 400 when the criteria fail; 409 when either row is already in a transfer.
  - `DELETE /api/traspasos/{id}` → 204 (undo); 404 when not the user's.
  - `POST /api/traspasos/descartados` body `{cargoId, abonoId}` → 204, idempotent; 404 when either row is not the user's.
  - Every read path that leaves `sobregiro` out of totals also leaves out both rows of a confirmed transfer (month summary and detected income, annual summary, income total, bucket detail subtotals and header). The lists that expose `sobregiro` also expose `traspaso: boolean` (month list, bucket detail, bucket-month detail, income detail, CSV as a new last column `Traspaso`).
  - Error codes follow the existing contract convention for `code` (ADR-005 §5); report if a new enum value needs the `contrato-incompatible` label.
  - Multi-tenant: every query filters by `userId` in the WHERE; an integration test proves user B can neither see, confirm, undo nor discard user A's movements.
- S7. Out of scope: the app screens (screen 25 and showing refunds/transfers) go to a follow-up issue.

## Tasks

- [x] T1 (S2-S5) rule 5: spending buckets net credits, bucket detail subtotals and rows, contract descriptions, clients, requirements doc. Route: inline. Risk: none (requested change to money totals, unit tests with mutation proof). Commits: feat(api) rule 5 and chore(clients) in `git log`.
- [ ] T2 (S1, S6, S8) rule 4: migration (pair link + rejected pairs table), suggestions, confirm, undo, reject, exclusion from totals, contract, clients, requirements doc. Route: delegated writer (context backstop). Risk: item 1 (migration), item 2 (user-scoped endpoints). Commits 4258d68f (feat) and e8d75a4d (clients). Independent verifier running.
- [ ] T3 (S1-S7) docs, independent verifier (item 1), PR, follow-up issue for the apps.

## Log

- L1 (2026-12-12, user): "si", to "¿Cierro #141 y arrancamos #142 decidiendo las reglas 4 y 5?".
- L2 (2026-12-12) Rule 15 was already done in #358. Rules 4 and 5 were "Propuesta". Today every credit lands in Ingreso at import (`categorizar-transaccion.use-case.ts:126`), and a spending bucket sums only `totalCargo` (`resumen-mes-assembly.ts:41-43`), so a refund inflates detected income and subtracts nothing. Reclassification already accepts moving a credit to any category.
- L3 (2026-12-12, user) Rule 4 detection: "Pareo entre cuentas (Recomendado)".
- L4 (2026-12-12, user) Rule 5: "Reclasificar + restar (Recomendado)".
- L5 (2026-12-12, user) Rule 5 excess refund: "Categoría negativa (Recomendado)".
- L6 (2026-12-12) T1 done. RED: 4 tests failed for the expected reason (`expected 100000n to be 70000n`, `expected 0n to be -45000n`, `expected 20000n to be 0n`), then GREEN. The header-total tests were written after the code, so a mutation proof: removing the $0 floor and going back to charges only turned them red. `gastoNeto` in `resumen-mes-assembly.ts` (summary, annual, semáforo) and `montoQueCuenta` in `agrupar-detalle-por-categoria.ts` (detail subtotal, signed row `monto`, also skips sobregiro rows like /resumen). The old test "subtotal = Σ cargo únicamente" pinned the replaced behavior with impossible rows (cargo and abono both > 0) and was replaced. Contract: descriptions only (no schema shape change). Checks: unit 355 files / 4113 tests, `tsc`, `lint:ci` 0 errors, `openapi:check`, both clients regenerated (doc comments only, no generator warnings). An explorer read the 42 int/e2e seeds with abono > 0: none puts a credit in a spending bucket and asserts a total, so CI expectations do not change (one parent spot check on `bucket-detalle-mes.e2e-spec.ts`).
- L7 (2026-12-12, user) Rule 4 rejected suggestion: "Se recuerda el rechazo (Recomendado)".
- L8 (2026-12-12) S8 design written by the parent for the T2 writer. No boolean column: the transfer link lives in its own table so deletions cannot leave stale flags. T2 delegated to one bounded writer for the context backstop (parent context is long after T1 and the mapping).
- L9 (2026-12-12) T2 writer done, S1/S6/S8 followed without deviation. RED per rule reported (pair criteria mutation `<=`→`<` red; exclusion tests `expected 150000n to be 100000n`, `expected 500000n to be 100000n`, `expected 1900000n to be 1500000n`; missing modules for use cases/routes/repo). Writer checks: `tsc` 0 errors, `lint:ci` 0 errors, unit 362 files / 4175 tests, `openapi:check`, `env:example:check`, `build`, Android `testDebugUnitTest` exit 0, iOS `MirachTests` 1119 passed; generators without warnings. Parent: diff inside the allowed surfaces, unit suite rerun 4175 passed. Migration `20261212000000_add_traspaso`: two new tables, cascade FKs, RLS. Error codes live in descriptions, not an enum (same as #358). `test/traspaso.int-spec.ts` runs only in CI. Authored size vs main ~2.9k lines without generated files, mostly tests: delivery strategy question pending when publishing.
