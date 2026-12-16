# Mutation testing on the money domain (#165)

Objective: Stryker mutation testing limited to the money domain, with a script and a path-filtered CI job that fails below a score threshold (issue #165, ADR-010 §2). Branch `test/stryker-dinero`. Delivery: `ask-on-risk` (forecast ~300 authored lines plus new tests). Runner: `pnpm api test` (vitest) and `pnpm api test:mutation` (Stryker).

## Specs

- **S1** — Issue #165: "Agregar `@stryker-mutator/core` y `@stryker-mutator/vitest-runner` como dependencias de desarrollo de `apps/api` (respetando `minimum-release-age` de `.npmrc`)." Version 10.1.1 (published 2026-10-23).
- **S2** — Issue #165: "`stryker.config` limitado al dominio de dinero: `resumen-mes.ts`, `estado-semaforo.ts`, `semaforo-detalle.ts`, `resumen-anual.ts`, `transaccion.mapper.ts` y los value objects de montos." Assumption: no separate amount value object exists; money lives in those five files.
- **S3** — Issue #165: "Script `pnpm api test:mutation`."
- **S4** — Issue #165: "Job de CI que corra solo cuando cambian esos archivos, con un umbral de puntaje de mutación (`thresholds.break`)."
- **S5** — Issue #165: "Primera corrida: matar los mutantes sobrevivientes con pruebas o justificar cada uno."
- **S6** — Acceptance: "`pnpm api test:mutation` corre y reporta el puntaje del módulo de dinero." "El CI falla si el puntaje baja del umbral acordado."

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 — Dependencies, `stryker.config`, script, first run report | S1–S3, S6 | inline | in progress | |
| T2 — Kill or justify surviving mutants | S5 | inline | pending | |
| T3 — CI job with path filter and `thresholds.break`; docs | S4, S6 | inline | pending | |

Route evidence: no writer reason (one area, sequential dependent units).
Risk: item 5 (dependencies and CI).

## Log

- **L1** (2026-12-16, user): "si, vamos con el #165"
