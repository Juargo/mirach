# Product events and «¿te sirvió?» (#388)

Objective: product-event infrastructure from ADR-011 §2 plus the SOP-03 question in both apps. Branch `feat/eventos-te-sirvio`. Delivery: `ask-on-risk` (forecast ~1,500 authored lines). Runners: `pnpm api test` (vitest), `xcodebuild ... test` (iOS), `./gradlew testDebugUnitTest` (Android).

## Specs

- **S1** — Table `EventoProducto` per issue #388: "tabla `EventoProducto` (`nombre` de una lista cerrada, `userId`, `ocurridoEn`, `plataforma`, `versionApp`, `propiedades` `jsonb` con valores de listas cerradas), con migración y borrado de los eventos en la misma transacción que borra la cuenta". Migration enables RLS (issue #105 convention). Account merge reassigns the origin user's events to the destination (assumption: events follow the rest of the merged data).
- **S2** — "`POST /api/eventos` en lotes, con cada evento validado contra un esquema Zod; sin montos, glosas, emails ni texto libre". `plataforma` and `versionApp` come from the existing `x-app-platform`/`x-app-version` headers. Additive contract change (ADR-005); `openapi.json` and both generated clients regenerated.
- **S3** — Scope decision (L2): "Infra + te_sirvio": only `respuesta_te_sirvio` is accepted now; the closed name list is ready to grow; the other ADR-011 §2 events go in a separate issue.
- **S4** — Placement decision (L3), iPhone and Android: "Una tarjeta en línea en el resumen, con «Sí» y «No» y opción de descartarla. Aparece la primera vez que se ve el resumen después de confirmar una cartola, una vez por cartola, y se oculta al responder." Answering sends `respuesta_te_sirvio`; dismissing sends nothing. Requires carrying `ingestaId` from the commit response to the summary.
- **S5** — "Catálogo de pantallas actualizado": card and `POST /api/eventos` in `docs/catalogo/flujos/inicio-y-movimientos.md`; fix the SOP-03 sentence in `flujos/ayuda-y-soporte.md`.

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 — API persistence: Prisma model, migration (RLS, CHECK on `nombre`), repository, delete with account, reassign on merge | S1 | inline | done; verifier PASS | a9a714cd |
| T2 — API domain + use case + `POST /api/eventos` + OpenAPI | S2, S3 | inline | done | 7e7d8ef1 |
| T3 — iOS: regenerate client, carry `ingestaId`, card on Resumen, answered-store, tests | S2, S4 | delegated (parallel writer) | done | 0775378c |
| T4 — Android: same as T3 | S2, S4 | delegated (parallel writer) | done | 4a814b0e |
| T5 — Catalog + follow-up issue for the other ADR-011 §2 events | S3, S5 | inline | done; follow-up issue #389 | ef628157 |

Risk: T1 is item 1 (deletion of stored user data in the account-deletion transaction and merge); own commit. Deploy: Render does not run migrations; the additive migration is applied to production before merging.

## Log

- **L1** (2026-12-14, user): "dale, empecemos con el #388"
- **L2** (2026-12-14, user, scope): "Infra + te_sirvio (Recomendado)"
- **L3** (2026-12-14, user, placement): "Tarjeta en el resumen (Recomendado)"
- Map (explorer): template is POST /api/consentimientos; deletion transaction in `prisma-cuenta.repository.ts:23-41`; merge in `prisma-fusion-cuentas.repository.ts`; headers parsed in `middleware/app-client-headers.ts`; iOS must not use UserDefaults (file store like `OnboardingSeenStore`); apps drop `ingestaId` today.
- T1 RED→GREEN: 3 new unit tests failed, then passed; independent verifier PASS (only `prisma-cuenta` and `prisma-fusion-cuentas` delete users in production code). Its minor note (merge test should show the destination's own events survive) is applied in T2. Integration specs not run locally (need a local DB; CI runs them).
- T2 RED→GREEN: 4 new spec files failed to load, then 19 tests passed; OpenAPI test RED→GREEN. Request body: `{ eventos: [...] }`, 1–50 events, 204. The event schema is the object itself, not a single-member `oneOf`: it would be the contract's only `oneOf`, which the Kotlin generator handles poorly; a second event turns it into a discriminated union without changing the wire format of this one. `ingestaId` is not sent: ADR-011 lists only closed-list properties. Checks: `pnpm api test` 4252 passed; lint 0 errors (3 pre-existing warnings); tsc, `openapi:check`, `env:example:check`, build OK. Generated clients are regenerated in T3/T4, so CI is red on this commit alone.
- T3/T4 route: Writer trigger (a), two independent units with disjoint surfaces (`apps/ios/**`, `apps/android/**`), launched together; parent owns git and checked each diff against its surface.
- T3 iOS: 1249 MirachTests passed (writer); parent spot check `-only-testing:MirachTests/TeSirvioTests` TEST SUCCEEDED. RED by mutation (4 of 8 card tests failed with recording disabled). UI tests not run. Pending card lives in memory: an app restart before answering drops it.
- T4 Android: 1119 unit tests passed (writer), RED by compile failure first; `assembleDebug lint` OK, lint report 0 errors. Parent rerun of ResumenViewModelTest + SubirCartolaViewModelTest: 39/39 each. One parent run failed in 1m31s while the writer's gradle run was still active; `ResumenViewModelTest.aRejectedSessionSignsOutThroughTheSingle401Path…` (MockWebServer, ~90s) was seen flaky under load by the writer too.
- Seam: `openapi:check` OK; both generators re-run with no diff.
- T5: catalog updated (Inicio row 05 cites SOP-03; endpoint, two actions, state, contract rule; ayuda-y-soporte sentence fixed). Follow-up issue: repo has no YAML Issue Form, so the issue-creation skill stops; draft prepared, waiting for the user.
- **L4** (2026-12-14, user): "dale, créalo en Markdown". Follow-up issue #389 created and read back (title and body match).
- PR #390 opened (single PR, user choice "Un solo PR (Recomendado)", 2026-12-14). Migration must be applied to production before merge.
- **L5** (2026-12-14, user): "aplica la migración en producción". Applied `20261214000000_add_evento_producto` to Supabase `mirach` via execute_sql in one transaction plus its `_prisma_migrations` row (checksum = sha256 of migration.sql). Verified: RLS on, 0 rows, 4 constraints, 3 indexes, checksum and 1 step recorded.
