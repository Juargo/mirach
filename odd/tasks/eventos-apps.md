# App product events, stage 2 of #389

Objective: the app events of ADR-011 §2 (`resumen_visto`, `onboarding_paso`, `guia_banco_abierta`) in the API contract and in both apps (issue #389, stage 2 of 3). Branch `feat/eventos-apps`. Delivery: `ask-on-risk` (forecast ~1,200 authored lines). Runners: `pnpm api test` (vitest), `xcodebuild ... test` (iOS), `./gradlew testDebugUnitTest` (Android).

## Specs

- **S1** — Issue #389: "iPhone y Android: `resumen_visto`, `onboarding_paso`, `guia_banco_abierta`". Issue #389: "con dos o más eventos de las apps, el esquema pasa a `z.discriminatedUnion('nombre', …)`". ADR-011 §2: "Prohibido en eventos: montos, glosas, emails, nombres de categorías escritos por el usuario y cualquier texto libre. Un test valida cada evento contra un esquema Zod." No migration: the CHECK already allows the three names (stage 1).
- **S2** — `resumen_visto` (L2): "Cada mes cargado (Recomendado)": "Se envía al cargar el resumen y al cambiar de mes, pero no al refrescar. Propiedad `conDatos` (sí/no), según lo que la pantalla ya trata como mes con datos (`!sinIngreso`)."
- **S3** — `onboarding_paso` (L3): "Al mostrar cada paso (Recomendado)": "Se envía con `paso` (ingreso, perfil o cartola) cada vez que aparece un paso."
- **S4** — `guia_banco_abierta` (L4): "Banco y origen (Recomendado)": "`banco` (lista cerrada de bancos) y `origen`: desde Ayuda o desde el flujo de subir o agregar una cartola." Assumption: `banco` takes the `BancoConocido` values (the guides use the same five names); `origen` is `ayuda` | `subir_cartola`.
- **S5** — Sending (L5): "Al momento, sin cola (Recomendado)": "Igual que `respuesta_te_sirvio`: se envía el evento al ocurrir y, si falla, se pierde." A failed send never changes the screen.
- **S6** — Additive contract change (ADR-005): `openapi.json` and both generated clients regenerated; the wire format of `respuesta_te_sirvio` does not change.
- **S7** — Contract shape (technical, T1): each app event is a named schema (`EventoRespuestaTeSirvio`, `EventoResumenVisto`, `EventoOnboardingPaso`, `EventoGuiaBancoAbierta`) and the batch item is `EventoApp`, a `oneOf` with `discriminator` on `nombre`. The Kotlin generator (7.25, kotlinx) cannot build a `oneOf` (sealed base without subclasses), so `apps/android/scripts/generate-api.sh` maps `EventoApp` to `kotlinx.serialization.json.JsonObject`; Android encodes each typed generated event into it. iOS gets a generated `enum EventoApp`.

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 — API: domain types and closed lists, Zod discriminated union, OpenAPI, tests | S1–S4, S6 | inline | done | 9bd886f4 |
| T2 — iOS: regenerate client, send the three events, tests | S1–S6 | delegated (parallel writer) | done | 3dfc7386 |
| T3 — Android: same as T2 (plus the generator mapping of S7) | S1–S7 | delegated (parallel writer) | done | f6a3140e |
| T4 — Docs: ADR-011 note, screen catalog | S1–S5, S7 | inline | done | f0d8628c |

Risk: no migration, no stored-data change; additive contract change (item 3 not triggered: adding events). Route evidence for T2/T3: Writer trigger (a), two independent units with disjoint surfaces (`apps/ios/**`, `apps/android/**`), each several files and 100+ lines, launched together after T1 fixes the contract.

## Log

- **L1** (2026-12-15, user): "ok" (to "¿Arranco con la etapa 2?" of #389)
- **L2** (2026-12-15, user, resumen_visto): "Cada mes cargado (Recomendado)"
- **L3** (2026-12-15, user, onboarding_paso): "Al mostrar cada paso (Recomendado)"
- **L4** (2026-12-15, user, guia_banco_abierta): "Banco y origen (Recomendado)"
- **L5** (2026-12-15, user, sending): "Al momento, sin cola (Recomendado)"
- Map (explorer): domain enum already has the three names; `eventos.schema.ts:39` is the single event, to become a discriminated union (a `oneOf` in OpenAPI; the Kotlin generator handled a single-member `oneOf` poorly: check the generated client). iOS sends via `OpenAPIMirachAPI+Eventos.swift`, summary `ResumenViewModel`, onboarding `OnboardingViewModel.Step`, guide `GuiaBancoStepsView` (opened from Ayuda and Agregar). Android: `GeneratedMirachApi.kt:357`, `ResumenViewModel`, `OnboardingViewModel.Step`, `GuiaBancoScreen(selected)` (from Ayuda and SubirCartola). `sinIngreso` drives the empty/with-data branch in both apps.
- T1 RED→GREEN: 12 schema/OpenAPI tests failed, then passed. Contract probe: an anonymous `oneOf` made the Kotlin generator collapse the item to `guia_banco_abierta` only; named schemas plus discriminator gave a sealed class with no subclasses; mapping `EventoApp` to `JsonObject` gives `eventos: List<JsonObject>` with typed `Evento*` classes. iOS generated `enum EventoApp` with one case per event. OpenAPI test now asserts the discriminator mapping; mutation (dropping one schema id) turned it red. Checks: `pnpm api test` 4354 passed and 1 failed (the OpenAPI test still expected an inline body); that test was rewritten and its file rerun green (84/84); lint 0 errors (3 pre-existing warnings); tsc, `openapi:check`, `env:example:check`, build OK. Generated clients and the Android script change are left in the working tree for T2/T3 (CI red on 9bd886f4 alone, as in #388). Risk: none (additive; respuesta_te_sirvio wire format unchanged).
- T4: ADR-011 §2 records the three app events, their properties, sending without a queue and the contract shape (S7); catalog rows in inicio-y-movimientos, primer-uso, subir-cartola and ayuda-y-soporte. Structural readback only (passive docs).
- T2 iOS (writer): one `enviarEvento(_ EventoProducto, ocurridoEn:)` replaces `enviarRespuestaTeSirvio`; `registrar` is the fire-and-forget wrapper. resumen_visto after `.loaded`, skipped on refresh (`isRefresh`) and on failure; onboarding_paso through a private `show(_:)` plus `begin()` for the first step; guia_banco_abierta from `GuiaBancoStepsView.task` with `origen` passed by AyudaView (ayuda) and AgregarView (subir_cartola). RED: 4 issues in 3 tests before implementing. Writer: 1260 MirachTests passed; regeneration reproduced the same Generated diff. Parent spot check: `-only-testing` TeSirvioTests/OnboardingViewModelTests TEST SUCCEEDED; diff within `apps/ios/Mirach/**` and `MirachTests/**`. Not covered: the SwiftUI call sites themselves (no UI tests run).
- T3 Android (writer): `ProductEvent` sealed type and one `sendEvent`; `EventWire.kt` encodes the typed generated `Evento*` with the generated `Serializer.kotlinxSerializationJson`. resumen_visto after `State.Loaded`, skipped on refresh and failure; onboarding_paso deduped against the last reported step (rotation does not repeat it); guia_banco_abierta on tapping a bank (rotation cannot re-fire it), from SubirCartola and from AyudaRoute (now takes `api`). RED: 13 of 75 selected tests failed with stubs. Writer: `./gradlew testDebugUnitTest assembleDebug lint --no-daemon` BUILD SUCCESSFUL after fixing its own 401 test; regeneration identical. Parent spot check: EventosApiTest 6/6, OnboardingViewModelTest 16/16, GuiaBancoTest 9/9; diff within surface. Not covered: the Help call site (composable one-liner). Seam: `openapi:check` OK. Writer scratch removed by the parent.
- Risk: none (additive contract; app clients changed together; no stored data).
- PR #395 opened (single PR, user choice "un solo PR", 2026-12-15). Full API suite before push: 373 files / 4356 passed. No migration to apply.
