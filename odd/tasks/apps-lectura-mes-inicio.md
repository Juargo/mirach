# Month reading on the home screen, iPhone and Android (#136)

Objective: show the phrase of the month, «Datos hasta el …» and «Sin gastar» on the month home screen of both apps, from `GET /api/resumen/lectura` (#326, merged in #341). Branch: `feat/apps-lectura-mes-inicio`. Delivery: `ask-on-risk`; forecast about 700 authored lines (two platforms). Runners: iOS `xcodebuild test ... -only-testing:MirachTests` (see `.github/workflows/ci.yml:915`), Android `./gradlew testDebugUnitTest assembleDebug lint` in `apps/android`.

## Specs

- **S1** Both apps call `GET /api/resumen/lectura` with the same `periodo` as `GET /api/resumen`, every time the resumen is fetched (first load, month change, retry, refresh), under the same stale-answer guard (`generation`). On a month change nothing of the previous month stays visible (catalog: "Cargando un mes: no se muestran datos del mes anterior"). The generated clients already have the operation; nothing is regenerated.
- **S2** If the lectura call fails (any error, including 403 or bad data), the home screen still shows the month as today, without the three new items. The failure is silent, like `fetchPlan`/`fetchPeriodos`. A resumen failure keeps its current behavior.
- **S3** «Datos hasta el 18 de octubre»: small caption under the month selector, from `datosHasta` (`YYYY-MM-DD`). Format: day without leading zero, full lowercase Spanish month name, no year. Hidden when `datosHasta` is `null` (VIS-04). User decision: "Propuesta (Recomendado)".
- **S4** Phrase of the month: `frase.texto`, shown as is, right under the month verdict. Hidden when `frase` is `null` (VIS-03, VIS-11, VIS-17). The app does not word, compute or modify it (ADR-001).
- **S5** «Sin gastar $120.000»: a row under the income row, from `sinGastar` (money string parsed with the existing money parsers, formatted with the existing money formatter). It shows also in large text, where the half donut is hidden. Hidden when `sinGastar` is `null`. A value of `"0"` shows as «$0».
- **S6** When `sinIngreso` (empty month), the screen keeps showing the empty month state only; none of the three items appears.
- **S7** Accessibility: each new item reads as one element to VoiceOver/TalkBack, with the same words shown.
- **S8** Tests in each app: view model (lectura loaded with resumen, same periodo; lectura failure leaves the month loaded; month change resets), mapper (all nullable fields), date formatter, and the presentation of the three items (shown/hidden). Each test must be able to fail.
- **S9** Docs: `docs/catalogo/flujos/inicio-y-movimientos.md` stops saying the apps do not show these items (L66, L84) and lists `/api/resumen/lectura` in the endpoints table (L24). The checklist of issue #136 is the user's to tick.
- Out of scope: `cantidadDesconocido` (not in the issue's checklist; no UI defined for it).

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 iPhone | S1-S8 | delegated (Writer trigger a: two independent platforms, disjoint surfaces, launched together) | done (RED: test build could not find `LecturaMes`/`lectura`; GREEN: `xcodebuild test -only-testing:MirachTests` 991 tests pass, rerun by the parent; mutations in `select` and `Format.dayMonth` turn tests red; layout not seen on a simulator) | d96509da |
| T2 Android | S1-S8 | delegated (Writer trigger a, same turn as T1) | done (RED: unresolved `lectura`/`dayMonth`; GREEN: `./gradlew testDebugUnitTest assembleDebug lint` BUILD SUCCESSFUL; mutation of the silent catch turns 2 tests red; layout not seen on a device) | e8a027e9 |
| T3 Catalog docs | S9 | inline (parent, shared file) | done (structural readback) | bfd18d9b |

## Log

- **L1** (2026-12-07) User request, verbatim: "trabajemos en el #136".
- **L2** (2026-12-07) #238 does not block: the data is in a new endpoint, `GET /api/resumen` is unchanged.
- **L3** (2026-12-07) Placement asked. User chose "Propuesta (Recomendado)": «Datos hasta» under the month selector, the phrase right under the verdict, «Sin gastar» as a row under the income row, also in large text. Lectura failure: the screen shows without the three items.
- **L4** (2026-12-07) Both writers done. Parent moved the iOS stub `lectura` from `LecturaMes.swift` into `StubMirachAPI` in `App/AppEnvironment.swift`, next to its other methods; reran the iOS unit suite: 991 pass. Android `./gradlew testDebugUnitTest assembleDebug lint` passed (writer). UI tests (iOS shards) and the look on a device are not checked locally; CI runs the UI shards.
- **L5** (2026-12-07) Risk: none (additive method on the API protocols; no shared behavior changed). RDD is off (global), so no native review.
- **Next step**: push and PR are the user's call. Forecast exceeded ~400 lines: `ask-on-risk` asks for the chain strategy when publishing.
