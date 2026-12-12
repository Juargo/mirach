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
- S7. Out of scope: the app screens (screen 25 and showing refunds/transfers) go to a follow-up issue.

## Tasks

- [x] T1 (S2-S5) rule 5: spending buckets net credits, bucket detail subtotals and rows, contract descriptions, clients, requirements doc. Route: inline. Risk: none (requested change to money totals, unit tests with mutation proof). Commits: feat(api) rule 5 and chore(clients) in `git log`.
- [ ] T2 (S1, S6) rule 4: migration (pair link + rejected pairs table), suggestions, confirm, undo, reject, exclusion from totals, contract, clients, requirements doc. Route: inline. Risk: item 1 (migration).
- [ ] T3 (S1-S7) docs, independent verifier (item 1), PR, follow-up issue for the apps.

## Log

- L1 (2026-12-12, user): "si", to "¿Cierro #141 y arrancamos #142 decidiendo las reglas 4 y 5?".
- L2 (2026-12-12) Rule 15 was already done in #358. Rules 4 and 5 were "Propuesta". Today every credit lands in Ingreso at import (`categorizar-transaccion.use-case.ts:126`), and a spending bucket sums only `totalCargo` (`resumen-mes-assembly.ts:41-43`), so a refund inflates detected income and subtracts nothing. Reclassification already accepts moving a credit to any category.
- L3 (2026-12-12, user) Rule 4 detection: "Pareo entre cuentas (Recomendado)".
- L4 (2026-12-12, user) Rule 5: "Reclasificar + restar (Recomendado)".
- L5 (2026-12-12, user) Rule 5 excess refund: "Categoría negativa (Recomendado)".
- L6 (2026-12-12) T1 done. RED: 4 tests failed for the expected reason (`expected 100000n to be 70000n`, `expected 0n to be -45000n`, `expected 20000n to be 0n`), then GREEN. The header-total tests were written after the code, so a mutation proof: removing the $0 floor and going back to charges only turned them red. `gastoNeto` in `resumen-mes-assembly.ts` (summary, annual, semáforo) and `montoQueCuenta` in `agrupar-detalle-por-categoria.ts` (detail subtotal, signed row `monto`, also skips sobregiro rows like /resumen). The old test "subtotal = Σ cargo únicamente" pinned the replaced behavior with impossible rows (cargo and abono both > 0) and was replaced. Contract: descriptions only (no schema shape change). Checks: unit 355 files / 4113 tests, `tsc`, `lint:ci` 0 errors, `openapi:check`, both clients regenerated (doc comments only, no generator warnings). An explorer read the 42 int/e2e seeds with abono > 0: none puts a credit in a spending bucket and asserts a total, so CI expectations do not change (one parent spot check on `bucket-detalle-mes.e2e-spec.ts`).
- L7 (2026-12-12, user) Rule 4 rejected suggestion: "Se recuerda el rechazo (Recomendado)".
