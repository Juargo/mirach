# App product events, stage 2 of #389

Objective: the app events of ADR-011 §2 (`resumen_visto`, `onboarding_paso`, `guia_banco_abierta`) in the API contract and in both apps (issue #389, stage 2 of 3). Branch `feat/eventos-apps`. Delivery: `ask-on-risk` (forecast ~1,200 authored lines). Runners: `pnpm api test` (vitest), `xcodebuild ... test` (iOS), `./gradlew testDebugUnitTest` (Android).

## Specs

- **S1** — Issue #389: "iPhone y Android: `resumen_visto`, `onboarding_paso`, `guia_banco_abierta`". Issue #389: "con dos o más eventos de las apps, el esquema pasa a `z.discriminatedUnion('nombre', …)`". ADR-011 §2: "Prohibido en eventos: montos, glosas, emails, nombres de categorías escritos por el usuario y cualquier texto libre. Un test valida cada evento contra un esquema Zod." No migration: the CHECK already allows the three names (stage 1).
- **S2** — `resumen_visto` (L2): "Cada mes cargado (Recomendado)": "Se envía al cargar el resumen y al cambiar de mes, pero no al refrescar. Propiedad `conDatos` (sí/no), según lo que la pantalla ya trata como mes con datos (`!sinIngreso`)."
- **S3** — `onboarding_paso` (L3): "Al mostrar cada paso (Recomendado)": "Se envía con `paso` (ingreso, perfil o cartola) cada vez que aparece un paso."
- **S4** — `guia_banco_abierta` (L4): "Banco y origen (Recomendado)": "`banco` (lista cerrada de bancos) y `origen`: desde Ayuda o desde el flujo de subir o agregar una cartola." Assumption: `banco` takes the `BancoConocido` values (the guides use the same five names); `origen` is `ayuda` | `subir_cartola`.
- **S5** — Sending (L5): "Al momento, sin cola (Recomendado)": "Igual que `respuesta_te_sirvio`: se envía el evento al ocurrir y, si falla, se pierde." A failed send never changes the screen.
- **S6** — Additive contract change (ADR-005): `openapi.json` and both generated clients regenerated; the wire format of `respuesta_te_sirvio` does not change.

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 — API: domain types and closed lists, Zod discriminated union, OpenAPI, tests | S1–S4, S6 | inline | pending | |
| T2 — iOS: regenerate client, send the three events, tests | S1–S6 | delegated (parallel writer) | pending | |
| T3 — Android: same as T2 | S1–S6 | delegated (parallel writer) | pending | |
| T4 — Docs: ADR-011 note, screen catalog | S1–S5 | inline | pending | |

Risk: no migration, no stored-data change; additive contract change (item 3 not triggered: adding events). Route evidence for T2/T3: Writer trigger (a), two independent units with disjoint surfaces (`apps/ios/**`, `apps/android/**`), each several files and 100+ lines, launched together after T1 fixes the contract.

## Log

- **L1** (2026-12-15, user): "ok" (to "¿Arranco con la etapa 2?" of #389)
- **L2** (2026-12-15, user, resumen_visto): "Cada mes cargado (Recomendado)"
- **L3** (2026-12-15, user, onboarding_paso): "Al mostrar cada paso (Recomendado)"
- **L4** (2026-12-15, user, guia_banco_abierta): "Banco y origen (Recomendado)"
- **L5** (2026-12-15, user, sending): "Al momento, sin cola (Recomendado)"
- Map (explorer): domain enum already has the three names; `eventos.schema.ts:39` is the single event, to become a discriminated union (a `oneOf` in OpenAPI; the Kotlin generator handled a single-member `oneOf` poorly: check the generated client). iOS sends via `OpenAPIMirachAPI+Eventos.swift`, summary `ResumenViewModel`, onboarding `OnboardingViewModel.Step`, guide `GuiaBancoStepsView` (opened from Ayuda and Agregar). Android: `GeneratedMirachApi.kt:357`, `ResumenViewModel`, `OnboardingViewModel.Step`, `GuiaBancoScreen(selected)` (from Ayuda and SubirCartola). `sinIngreso` drives the empty/with-data branch in both apps.
