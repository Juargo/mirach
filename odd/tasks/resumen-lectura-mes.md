# Month reading for the home screen (#326)

Objective: expose the month home data the summary lacks (VIS-03, VIS-04, VIS-17, MOV-05) through a new endpoint, `GET /api/resumen/lectura`. Branch: `feat/api-resumen-datos-inicio`. Delivery: `ask-on-risk`, one PR to main. Runner: `pnpm api test` (unit), `pnpm api test:integration` (local Postgres), plus `lint:ci`, `tsc`, `openapi:check`, `build`.

## Specs

- **S1** New endpoint `GET /api/resumen/lectura?periodo=YYYY-MM`, behind the same API key, session and free plan month window as `GET /api/resumen`. `periodo` resolves as in `/api/resumen` (absent means the last month with data; malformed is a scrubbed 400). `GET /api/resumen` does not change at all: the installed iOS builds reject any unknown field in its response (#238). User decision: "Endpoint nuevo (Recomendado)".
- **S2** `datosHasta`: date (`YYYY-MM-DD`) of the last movement of the period, `null` when the period has none (VIS-04). The app words «Datos hasta el …». Assumption: the date looks only at `[fechaInicio, fechaFin]`, not at the income tolerance window.
- **S3** `sinGastar`: the income base minus the sum of the three blocks, `"0"` when the blocks add up to more than the income, `null` when `sinIngreso`. Assumption taken from the catalog's description of the half donut ("deja vacío lo no gastado"); the requirements do not define it.
- **S4** `cantidadDesconocido`: number of movements of the period in "Desconocido" (MOV-05). Assumption: it counts the three internal "Desconocido" categories (one per block), plus the rows with neither block nor category that the readers already show as "Desconocido".
- **S5** `frase`: the phrase of the month, worded by the API. User decision: "Texto redactado por el API", then "sí, vamos con la frase en plata". `null` when `sinIngreso`. Exact texts:
  - Month `bien`: «Vas dentro de lo que te propusiste en todo.»
  - Necesidades: «Gastaste $80.000 más de lo que te propusiste en necesidades.»
  - Gustos: «Gastaste $80.000 más de lo que te propusiste en gustos.»
  - Gustos with "Desconocido": «Gastaste $80.000 más de lo que te propusiste en gustos. $50.000 son movimientos sin clasificar.»
  - Ahorro: «Ahorraste $60.000 menos de lo que te propusiste.»
- **S6** Rules of the phrase:
  - The amount is the exact difference between what the block holds and what its goal allows over the income base. Example approved by the user: income $1.000.000, goal 30%, spent $380.000 gives $80.000.
  - The goal amount is rounded so that a block off its goal never reads $0: down for Necesidades and Gustos, up for Ahorro (assumption).
  - When several blocks tie at the worst state, the phrase is about the one with the largest amount; a further tie follows the order Necesidades, Gustos, Ahorro.
  - The "Desconocido" amount is the smaller of the excess of Gustos and the total of Gustos in "Desconocido"; the second sentence appears only when Gustos is the block of the phrase and that amount is above zero.
  - Amounts are Chilean pesos with a dot as thousands separator and a leading `$`.
  - The block states (rule 9) stay in points; only the wording is in money.
- **S7** The figures travel next to the text: block of the phrase, amount, "Desconocido" amount, and the same two deviations in basis points (issue: "which bucket defines the month state and by how many points", "how many of the points over the goal of Gustos come from «Desconocido»").
- **S8** Additive change to `apps/api/openapi.json` (ADR-005), with the iOS and Android clients regenerated.
- **S9** Domain tests for the new figures with exact money types, covering rounding and sign (ADR-010).
- **S10** Integration test that one user cannot read another user's figures.
- **S11** VIS-03 and VIS-17 say "puntos"; update both requirements and catalog gap 15 so they match the money wording and the new endpoint.

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 Domain: `lectura-mes.ts` | S3, S5, S6, S7, S9 | inline (no Writer trigger: one dependent chain) | done (15 tests; 3 mutations go red) | 877202bc |
| T2 Application and persistence: port, use case, Prisma reader | S2, S4, S10 | inline | partial: unit tests pass; `test/lectura-mes.int-spec.ts` written, NOT run (permission to mutate the local test DB denied) | 877202bc |
| T3 HTTP: route, schema, DTO, month window, `openapi.json` | S1, S7, S8 | inline | done (403 test seen red before the guard; `/api/resumen` identical to main) | 877202bc |
| T4 Regenerated clients and docs | S8, S11 | inline | done (both generators exit 0; app builds not run locally) | 48b135ac |

## Log

- **L1** (2026-12-07) User request, verbatim: "trabajemos en el #326".
- **L2** (2026-12-07) Issue #326 open decision, asked: text or figures. User: "Texto redactado por el API".
- **L3** (2026-12-07) User: "Quiero mejorar este texto de puntos por algo que pueda entender gente que no sepa de matematicas". Proposal in money accepted: "sí, vamos con la frase en plata".
- **L4** (2026-12-07) Found #238 still true: `ResumenMesResponse` is emitted with `additionalProperties: false` and the generated Swift client guards it with `ensureNoAdditionalProperties`. A new field in `GET /api/resumen` would stop the home screen of every installed iOS build. User chose "Endpoint nuevo (Recomendado)".
- **L5** (2026-12-07) Risk: item 2, the new route has to be added to the free plan month window guard in `app.ts`; a 403 test pins it and an independent verifier checks it at the end.
- **L6** (2026-12-07) `bloque` is a plain string, like `buckets[].bucket`, not a nullable enum: the contract test keeps a closed list of nullable enum vocabularies.
- **L7** (2026-12-07) Checks on 877202bc: `pnpm api test` 350 files, 4036 tests pass; `lint:ci` 0 errors; `tsc` clean; `openapi:check`, `env:example:check` and `build` pass. Integration and e2e not run.
- **L8** (2026-12-07) RDD is off (global), so no native review. `review assess` failed as unassessable (untracked file); no tier recorded.
- **L9** (2026-12-07) Independent verifier (item 2): guard PASS, no blockers. S1-S9 PASS, S10 and S11 not verified by it (integration test not run; doc wording not read). Its note: `cantidadDesconocido` and `datosHasta` are covered only by the integration spec.
- **L10** (2026-12-07) The local integration run was blocked by the auto mode classifier (destructive DB action), not by the SSH session. User: "Avancemos sin ese test local". CI runs `pnpm api test:integration` against an ephemeral Postgres (`.github/workflows/ci.yml:382`), so S10 is verified by the PR's CI.
- **Next step**: push and PR are the user's call; S10 closes when the PR's integration job passes. The app side is #136.
