# Account merge keeps a declared income the destination lacks (#338)

Objective: the account merge (ADR-014) copies the origin's declared income when the destination has none.
Branch: `fix/fusion-conserva-ingreso`. Delivery: one PR to `main` (`single-pr`). Test runner: vitest (`pnpm api test`, integration with `pnpm api test:int` per `apps/api/CLAUDE.md`).

## Specs

- S1. "Si el destino tiene `ingresoDeclarado` en `null` y el origen tiene un valor, la fusión copia el del origen al destino."
- S2. "Si el destino ya tiene un ingreso, gana el destino, como hoy."
- S3. "El perfil de presupuesto y el día de corte siguen ganando el destino."
- S4. "`PrismaFusionCuentasRepository`: copiar `ingresoDeclarado` del origen cuando el del destino es `null`, dentro de la misma transacción y antes de borrar el origen."
- S5. "Tests de dominio y de integración: destino sin ingreso y origen con ingreso, destino con ingreso, y ninguno con ingreso."
- S6. "ADR-014, punto 7: agregar la excepción del ingreso."

## Tasks

- [x] T1 (S1-S6) commits 0e4fbe27 and the contract description commit. Repository change, unit and integration tests, ADR-014. Route: inline (one unit, no Writer trigger). Risk: item 1 (moves stored data between users), so an independent verifier runs after the checks.

## Log

- L1 (2026-12-08, user): "decidamos el 338", then picked "Completar el ingreso (Recomendado)".
- L2 (2026-12-08, user): "si, implementalo".
- L3: The specs quote the decision comment on #338. `perfilPresupuesto` (`@default("50_30_20")`) and `diaCorte` (`@default(1)`) cannot tell chosen from never chosen, which is why only the income is filled. The merge is guarded by `FOR UPDATE` locks on both `User` rows, so the copy is written with `WHERE ingresoDeclarado IS NULL` inside the same transaction.
- L4: RED/GREEN. Unit: `copia el ingreso declarado…` failed before the change, 15/15 after. Integration (local Postgres, env passed inline because `.env.test` does not exist): with the old repository only `a destination without a declared income takes the origin’s…` failed (13/14); with the change 14/14. `pnpm api test` 4039 passed, `tsc` clean, `lint:ci` 0 errors (3 warnings in Excel services, already on `main`).
- L5: Independent verifier: S1-S6 met, no blockers. Its one note (the `/api/cuenta/fusionar` description in `openapi.json` still said the caller always keeps its income) was fixed in `openapi-document.ts`, emitted, and both clients regenerated (comment-only diffs). `openapi:check` clean, `pnpm api test` 4039 passed.
