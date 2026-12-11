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

- [ ] T1 (S2, S3) domain rule, migration, schema, mapper sets the flag at ingest, unit tests. Route: inline. Risk: item 1 (migration).
- [ ] T2 (S4, S5) read paths skip overdraft credits, lists and CSV expose the flag, openapi, client regeneration. Route: inline, depends on T1.
- [ ] T3 (S6) backfill script with dry-run and its unit test. Route: inline. Risk: item 1 (changes stored data).
- [ ] T4 (S1-S7) docs, independent verifier, PR. Route: inline + delegated verifier (items 1).

## Log

- L1 (2026-12-10, user): "sigamos con el siguiente issue". I picked #142 because #139's remaining overdraft half depends on it.
- L2 (2026-12-10, user) Scope question for #142; answer: "Solo sobregiros (Recommended)".
- L3 (2026-12-10) Mapping found no real overdraft-credit glosa for any bank; today such a credit counts as Ingreso because the Ingreso rule runs before the catalog. Proposed detection `sobregiro` / `linea de credito` on credits only. User: "no tengo, usa tu propuesta".
