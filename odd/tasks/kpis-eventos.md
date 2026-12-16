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
| T1 — `ingesta_confirmada` counts: domain type, Zod schema, commit use case, tests | S3 | inline | pending | |
| T2 — Retention purge: port method, Prisma adapter, use case, boot + daily job, tests | S2 | inline | pending | |
| T3 — Migration with KPI views, checked against the local DB | S1, S4 | inline | pending | |
| T4 — Docs: ADR-011 note, apps/api/CLAUDE.md | S1–S3 | inline | pending | |

Route evidence: no writer reason (one repository area, sequential units under ~200 lines each).

## Log

- **L1** (2026-12-15, user): "si" (to "¿Arranco con la etapa 3 de #389?")
- **L2** (2026-12-15, user, retention): "Purga en el API (Recomendado)"
- **L3** (2026-12-15, user, classification quality): "Conteo en el evento (Recomendado)"
- Map (explorer): emit helper `application/services/eventos-ingesta.ts` `emitirResultadoIngesta`; Zod `infrastructure/eventos/evento-servidor.schema.ts` (`.strict()` props); domain `domain/value-objects/evento-producto.ts:209`; Desconocido id is `categoriaPorDefecto.id` local to `CommitIngestaUseCase.runCommit`; repo port `evento-producto-repository.port.ts` has no delete; `TareasEnSegundoPlano` has no timers; boot in `http-express/server.ts`, shutdown in `container.ts:665`; `IReloj` exists; CI has no migrate-diff check.
