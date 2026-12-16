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
| T1 — Dependencies, `stryker.config`, script, first run report | S1–S3, S6 | inline | done | e989e447 |
| T2 — Kill or justify surviving mutants | S5 | inline | done | d6b3d574 |
| T3 — CI job with path filter and `thresholds.break`; docs | S4, S6 | inline | done | (this commit) |

Route evidence: no writer reason (one area, sequential dependent units).
Risk: item 5 (dependencies and CI).

## Log

- **L1** (2026-12-16, user): "si, vamos con el #165"
- First run (T1): 93.36 % (221 killed, 4 timeout, 16 survived, all in `semaforo-detalle.ts`), 43 s. Stryker needed `plugins: ['@stryker-mutator/vitest-runner']` (pnpm isolated resolution).
- T2: 2 real gaps killed by tests (Amarillo state word "Saludable"; `bucketsCriticos` empty without income). 14 equivalent mutants justified with `Stryker disable` comments (redundant fail-closed guards, `?.` on slices that `ResumenMes.crear` always provides, unused Verde word). Score 100 %. `break: 100` chosen from ADR-010 §2 ("cada mutante sobreviviente es una prueba que falta"); assumption, adjustable.
- T3: CI job `mutation` with `money` path filter (forced on `main` like the other filters), added to the `CI success` gate; actionlint clean. Full unit suite 4380/4380, tsc and lint clean (3 pre-existing warnings).
- Verifier (2026-12-16): S1–S4 PASS; S5/S6 PARTIAL. Blocker: flaky 100 gate (1 of 3 runs at 99.54, exit 1) because default timeouts counted equivalent mutants in `estado-semaforo.ts` as killed. Correction: `timeoutFactor: 4` (0 timeouts) exposed 4 survivors there, all equivalent (null checks vs `bp >= null`, null skip, severity tie) and justified in place. Recheck: two runs at 100 %, 0 timeouts, ~38 s, exit 0. Residual: a `Stryker disable` silences the whole mutator on its line, so killable siblings (e.g. `>=` at the `bp < verdeMin` line) leave the score.
