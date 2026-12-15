# Server product events, stage 1 of #389

Objective: the server events of ADR-011 §2 (issue #389, stage 1 of 3: server, then apps, then SQL views and 13-month retention). Branch `feat/eventos-servidor`. Delivery: `ask-on-risk` (forecast ~1,200 authored lines). Runner: `pnpm api test` (vitest); `pnpm api lint`, `tsc`, `openapi:check`.

## Specs

- **S1** — Issue #389: "API: eventos del servidor emitidos desde los casos de uso: `cuenta_creada`, `consentimiento_aceptado`, `ingesta_preview`, `ingesta_confirmada`, `ingesta_fallida` (con banco, formato y código), `perfil_cambiado`, `plan_cambiado`, `cuenta_eliminada`".
- **S2** — Issue #389: "API: ampliar la lista cerrada de nombres (enum de dominio, esquema Zod por evento y migración que amplía el CHECK `EventoProducto_nombre_check`)". ADR-011 §2: "Prohibido en eventos: montos, glosas, emails, nombres de categorías escritos por el usuario y cualquier texto libre. Un test valida cada evento contra un esquema Zod." `POST /api/eventos` keeps accepting app events only: an app cannot send a server event (assumption).
- **S3** — Emission decision (L3): "Puerto propio (Recomendado)": a port `IEmisorEventos` the use case calls after success; it never blocks or propagates an error; a failed insert logs a warn and the use case result is unchanged.
- **S4** — `cuenta_eliminada` decision (L4): "Sin userId (Recomendado)": migration makes `userId` nullable; the event is written after the deletion with `userId` NULL and nothing that links to the deleted person.
- **S5** — `perfil_cambiado` decision (L5): "Presupuesto (Recomendado)": emitted when the budget profile is saved, with the profile id (closed list) and which fields changed (perfil, día de corte, ingreso), never amounts or custom goals.
- **S6** — Properties per event (assumptions, closed lists only): `cuenta_creada` {metodo: anonima|apple|google}, only when this request created the user (not a lost creation race); `consentimiento_aceptado` {tipo}, only from `POST /api/consentimientos` and not when the same version is already in force (the terms accepted at sign-up are implied by `cuenta_creada`); `perfil_cambiado` {perfil, cambios: perfil|dia_corte|ingreso}, nothing when the save changes nothing; `ingesta_preview` {banco, formato}; `ingesta_confirmada` {banco, formato}; `ingesta_fallida` {etapa: preview|commit, codigo, banco?, formato?} where `codigo` is a closed list mapped from the domain error; `plan_cambiado` {plan resultante, origen, tienda?} only when a change was applied; `cuenta_eliminada` {}. Server events carry no `plataforma`/`versionApp` (use cases do not receive the headers).

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 — Domain event names and types, Zod schema per server event, migration (CHECK widened, `userId` nullable), `IEmisorEventos` port and best-effort adapter | S2, S3, S4 | inline | done; verifier: 1 blocker fixed, recheck OK | 174f347e, 44feff37 |
| T2 — Container wiring; `cuenta_creada` (3 paths), `consentimiento_aceptado`, `perfil_cambiado`, `cuenta_eliminada` | S1, S4, S5, S6 | inline | done | (this commit) |
| T3 — `plan_cambiado` | S1, S6 | inline | pending | |
| T4 — `ingesta_preview`, `ingesta_confirmada`, `ingesta_fallida` (pipeline keeps banco and formato on failure; code mapping) | S1, S6 | inline | pending | |
| T5 — Docs: ADR-011 note with the decisions, apps/api/CLAUDE.md, issue #389 progress | S1–S6 | inline | pending | |

Risk: T1 is item 1 (migration changes the stored format: nullable `userId`, widened CHECK); own commit. Deploy: Render does not run migrations; the migration is additive-compatible (widening) and is applied to production before merging.

## Log

- **L1** (2026-12-15, user): "si" (to "¿Arranco con el #389?")
- **L2** (2026-12-15, user, scope): "Por etapas (Recomendado)"
- **L3** (2026-12-15, user, emission): "Puerto propio (Recomendado)"
- **L4** (2026-12-15, user, cuenta_eliminada): "Sin userId (Recomendado)"
- **L5** (2026-12-15, user, perfil): "Presupuesto (Recomendado)"
- Map (explorer): no use case emits events; transactions live only in Prisma adapters; `ITareasEnSegundoPlano` (setImmediate, drained on shutdown) is the only fire-and-forget seam. `EventoProducto.userId` is NOT NULL with FK RESTRICT. Error codes exist only in the HTTP layer (`ingesta.routes.ts` `aHttpError`/`aCommitHttpError`); the pipeline loses banco and formato on failure. Plan is derived; writers are `PrismaDerechosPlusWriter.aplicar` (webhook and reconcile). No AsyncLocalStorage request context.
- T1 RED→GREEN: emitter spec and server schema spec failed to load, repository `registrarDelServidor` failed; then 25 focused tests passed. The route already rejected a server event name (pinned as a regression test). The migration also adds the three app event names of stage 2, so stage 2 needs no migration, and a CHECK that only `cuenta_eliminada` may have a null `userId`. A guard test compares the CHECK of the last migration with the domain enum. The existing int-spec used `resumen_visto` as an out-of-list name; changed to `evento_inventado`. Each event's type and Zod schema land with the task that emits it; the emitter stamps `ocurridoEn` with `IReloj` and writes through `ITareasEnSegundoPlano`. Container wiring moved to T2 (no consumer yet). Checks: `pnpm api test` 372 files / 4263 passed; lint 0 errors (3 pre-existing warnings); tsc, `openapi:check` (unchanged), `env:example:check`, build OK. Integration specs not run locally (restricted; CI runs them). RDD is off globally: no native review. Independent verifier launched (item 1).
- T1 verifier: BLOCKER: the optional relation made Prisma's default `onDelete` SET NULL while the migration keeps RESTRICT (drift; `prisma migrate diff --from-schema <base> --to-schema <new>` emitted a FK change). Fixed with `onDelete: Restrict` in 44feff37; recheck by the parent: the same diff now emits only `ALTER COLUMN "userId" DROP NOT NULL`. Not run: `prisma migrate diff --from-migrations ... --shadow-database-url` (needs a DB; CI migrates an ephemeral Postgres). Advisory kept: the Zod schema validates the event, not its pairing with `userId`; types and the CHECK cover it. Verifier scratch removed.
- T2 RED→GREEN: new tests failed (missing emission; existing ones failed on the shifted constructor), then 372 files / 4291 tests passed. Mutations (always emit consent; emit an empty profile change) turned one test red each. Emitter injected as a required constructor parameter in the six use cases and four factories; the `crearAuthGoogle` arity guard moves to 7 (the emitter is shared, like the logger). `TareasEnSegundoPlano` is now created before the auth graphs so the emitter reuses it (drained on shutdown). Integration specs updated to the new constructors but not run locally. Checks: lint 0 errors (3 pre-existing warnings), tsc, `openapi:check`, `env:example:check`, build OK. Risk: none (internal constructors only; no contract change).
