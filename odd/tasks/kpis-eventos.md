# KPI views and event retention, stage 3 of #389

Objective: the SQL views of the ADR-011 §1 KPIs over `EventoProducto`, the 13-month retention, and the counts that feed classification quality (issue #389, stage 3 of 3). Branch `feat/kpis-eventos`. Delivery: `ask-on-risk` (forecast ~600 authored lines). Runner: `pnpm api test` (vitest); views checked against the local test DB (`pnpm api db:up`, `test:db:setup`).

## Specs

- **S1** — Issue #389: "Vistas SQL de los KPIs (activación, tiempo de onboarding, tiempo hasta entender el mes, retención a 30 días, éxito de ingesta por banco y formato, calidad de clasificación)". ADR-011 §1 definitions: "Activación: % de cuentas nuevas que confirman su primera cartola dentro de 7 días"; "Tiempo de onboarding (PER-01): Desde `cuenta_creada` hasta el primer `resumen_visto` con datos"; "Tiempo hasta entender el mes (RNF-USA-003): Desde `ingesta_confirmada` hasta `resumen_visto`, más la respuesta a \"¿te sirvió?\" (SOP-03)"; "Retención a 30 días: % de cuentas activas en los días 28 a 35 después de crearse (abren el resumen o suben una cartola)"; "Éxito de ingesta (RNF-FIA-001): Vistas previas exitosas sobre intentos, por banco y formato"; "Calidad de clasificación: % de movimientos en \"Desconocido\" después de confirmar". Conversion KPIs are out of scope (`plan_cambiado` is postponed).
- **S2** — Issue #389: "Retención de 13 meses de los eventos". Decision (L2): "Purga en el API (Recomendado)": a use case deletes the events older than 13 months at server start and then once a day in the background; failure logs a warn and never stops the server.
- **S3** — Decision (L3): "Conteo en el evento (Recomendado)": `ingesta_confirmada` adds `movimientos` and `desconocidos` (counts, never amounts), taken at commit time; the classification view reads only events. Assumption: `movimientos` counts the committed non-income rows (duplicates skipped, `Ingreso` excluded) and `desconocidos` those of them in the default "Desconocido" category, the same rule as the preview summary (`agruparClasificacionPreview`).
- **S4** — Migration is additive (views only): applied to production before merging.

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 — `ingesta_confirmada` counts: domain type, Zod schema, commit use case, tests | S3 | inline | done | 8c9a9517 |
| T2 — Retention purge: port method, Prisma adapter, use case, boot + daily job, tests | S2 | inline | done | f5b754e3 |
| T3 — Migration with KPI views, checked against the local DB | S1, S4 | inline | done | see T4 |
| T4 — Docs: ADR-011 note, apps/api/CLAUDE.md | S1–S3 | inline | done | (same commit as T3) |

Route evidence: no writer reason (one repository area, sequential units under ~200 lines each).

## Log

- **L1** (2026-12-15, user): "si" (to "¿Arranco con la etapa 3 de #389?")
- **L2** (2026-12-15, user, retention): "Purga en el API (Recomendado)"
- **L3** (2026-12-15, user, classification quality): "Conteo en el evento (Recomendado)"
- **L4** (2026-12-15, user): "si" (to running the local Docker DB, migrations and integration tests)
- **L5** (2026-12-15, user): "aplica la migración en producción"
- Map (explorer): emit helper `application/services/eventos-ingesta.ts` `emitirResultadoIngesta`; Zod `infrastructure/eventos/evento-servidor.schema.ts` (`.strict()` props); domain `domain/value-objects/evento-producto.ts:209`; Desconocido id is `categoriaPorDefecto.id` local to `CommitIngestaUseCase.runCommit`; repo port `evento-producto-repository.port.ts` has no delete; `TareasEnSegundoPlano` has no timers; boot in `http-express/server.ts`, shutdown in `container.ts:665`; `IReloj` exists; CI has no migrate-diff check.
- T1 RED→GREEN: 8 tests failed (4 domain, 2 schema, 2 use case), then passed. The default commit fixture has no patterns, so both spending rows are Desconocido (2/2); a row moved to an own category gives 2/1. Suite 4365 passed; lint 0 errors.
- T2 RED→GREEN: 8 unit tests failed, then passed. Separate port `IPurgaEventos` (only the job deletes by date), implemented by `PrismaEventoProductoRepository`. `TareaPeriodica` runs through `TareasEnSegundoPlano`, timer `unref`, stopped in `shutdown` before draining; started from `server.ts` after listening. Mutation: removing the month-end clamp turned the cutoff test red. Suite 4373 passed. Integration test of `borrarAnterioresA` written, not run yet (local DB down).
- T3: 7 views `kpi_*`, `security_invoker` because a view reads as its owner and would bypass the RLS of #105 through the Supabase Data API; the RLS int-spec now checks every view in public. Assumptions: UTC calendar months; a cohort counts once its window passed (7 days, 36 days); time to understand pairs a confirmation with the first summary within one hour; success counts every preview failure as an attempt, and `kpi_fallas_ingesta` splits by code. `test/kpis-eventos.int-spec.ts` fixes data in March 2020. Not run yet (local DB down).
- Local DB (L4, 2026-12-15, user: "si"): no `.env.test` exists and `.env*` writes are blocked, so the documented local values were passed as environment variables. Migrations including `vistas_kpis` applied to the Docker Postgres 16. Related int specs 17/17 on the first run. Mutations: `lt`→`lte` in the purge, `security_invoker` reset on one view, and the classification view without the counts filter each turned one test red; the view was restored from the migration. Full integration suite 53 files / 388 passed (a first run had 401s from a different random ENCRYPTION_KEY between seed and tests; reseeding with one key fixed it). tsc, lint (0 errors), openapi:check, env:example:check and build OK.
- Risk: item 1 (the purge deletes stored events, irreversible) and item 2 (views in `public` next to the Supabase Data API). Verification trigger fires.
- Independent verifier (sonnet): S1–S4 met, no blockers. It probed view boundaries (+7d exact, +28d, +36d, month edges, NULL bank, zero counts), a NOBYPASSRLS role reading 0 rows from every view, the cutoff across TZs and a 2020–2032 sweep, and Zod rejections; probe data rolled back. Advisories: (1) a count above int range would break the view's `::int` cast, fixed by capping the Zod count at 2147483647; (2) activation excludes exactly 7 days (half-open, like retention); (3) mixed device/server clocks, already documented; (4) skewed device events purge early, inherent; (5) the purge int test deletes old events DB-wide, fine with `fileParallelism: false`. Probes added: leap-day clamp, 13-month sweep, error message never logged, count cap, null count, extra `monto` key. Verifier scratch removed by the parent.
- Production (L5): `20261216000000_vistas_kpis` applied to Supabase `mirach` (Postgres 17.11) with `execute_sql` in one transaction plus its `_prisma_migrations` row (checksum 03d5de19…446a = sha256 of the committed migration.sql, applied_steps_count 1). Production was at `20261215000000_eventos_servidor` before. Verified: the 7 views exist with `security_invoker=true`, each answers a query, RLS on `EventoProducto` still on. All views return 0 rows because `EventoProducto` is empty in production.
