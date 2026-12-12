# apps-registro-manual

Objective: manual entry in the iOS and Android apps (issue #138: MOV-02, MOV-09, MOV-10). Branch `feat/apps-registro-manual`.
Delivery: ask-on-risk (forecast ~1500 authored lines across both apps). Runners: iOS `xcodebuild ... -only-testing:MirachTests test` (Swift Testing); Android `./gradlew testDebugUnitTest` (JUnit 4).

## Specs

- **S1 (issue #138, verbatim):** "Agregar transacción, gasto o ingreso a mano, error de fecha futura, resumen antes de guardar y detalle con borrado del movimiento manual." Requirements MOV-02, MOV-09, MOV-10. The contract and behavior are those of `docs/catalogo/flujos/registro-a-mano.md` (actions, contract rules, states, navigation, platform notes).
- **S2 (entry, user decision 2026-12-11):** "Pestaña «Agregar» (Recommended)": the «Subir» tab becomes «Agregar» and opens screen 06 with two choices, «Subir cartola» (the current upload flow, unchanged) and «Registrar a mano».
- **S3 (form):** type Gasto or Ingreso; amount (numeric keyboard, no decimals, `$1.234` only for display, sent as an integer string); date (no future days offered, default today); description; and, for a Gasto only, a category grouped by bucket (reuse the existing category sheet; `bucket` is the category's bucket on the wire). An Ingreso sends no `bucket` or `categoriaId`.
- **S4 (summary before saving):** the summary (screen 43) is always shown before calling the API; the POST runs on confirm. The confirm button is disabled while the request runs (no double submit).
- **S5 (errors):** a 400 keeps what was typed and marks the field named by its `code` (`FECHA_FUTURA` → date, screen 42; `DESCRIPCION_VACIA`/`DESCRIPCION_LARGA` → description; `MONTO_*`/`SIN_MONTOS` → amount; `CATEGORIA_FUERA_DE_CATALOGO`/`BUCKET_CATEGORIA_NO_CONCUERDA` → category; `BODY_INVALIDO` or unknown → generic message). 403 shows the existing Plus message; a connection failure and other errors show the existing generic failures; an expired session follows the existing session handling.
- **S6 (after saving):** 201 returns to Inicio (Resumen) and announces «Movimiento guardado»; Resumen and Movimientos reload.
- **S7 (delete, user decision 2026-12-11):** "En la hoja actual (Recommended)": when a row's `origen` is "Manual", the existing reclassify sheet (Movimientos and bucket detail) offers «Eliminar movimiento»; on iOS the income dialog of a manual income offers it too. It asks for confirmation (dialog with the consequence and a labelled destructive button). 204 removes the row, announces «Movimiento eliminado» and reloads Resumen; 404 removes the row (it no longer exists). Rows from a cartola never offer it. No editing (MOV-10).
- **S8 (docs):** update `docs/catalogo/flujos/registro-a-mano.md`, `docs/catalogo/README.md` (flow table and diagram: tab «Agregar»), `docs/catalogo/flujos/inicio-y-movimientos.md` (delete from the sheet, not a detail screen) and each app's README.

## Tasks

- T1 (S1-S7, iOS) delegated writer (parallel unit with T2, disjoint surface apps/ios) — done, 7247586d (MirachTests 1101 green, MirachUITests 60/60 green)
- T2 (S1-S7, Android) delegated writer (parallel unit with T1, disjoint surface apps/android) — done, 0b3d396d (testDebugUnitTest, compileDebugKotlin, lint green)
- T3 (S8, docs/catalogo) inline by parent — done, f7c515c2 (structural readback)

## Log

- L1 (2026-12-11, user): "si" (to «¿Seguimos con el #138 (registro a mano en las apps)?»).
- L2 (2026-12-11, user, entry point): "Pestaña «Agregar» (Recommended)".
- L3 (2026-12-11, user, delete): "En la hoja actual (Recommended)".
- L4 (2026-12-11): map. Neither app calls POST/DELETE /api/movimientos yet; generated clients already have both. No add entry, no movement detail screen, no date picker in either app. Manual rows are `origen == "Manual"` in bucket detail and incomes lists. Android has no NavHost (state-driven tabs in RootRoute/SignedInShell) and only JVM tests. Route: T1 and T2 are independent units with disjoint surfaces (writer trigger (a)); docs/catalogo is a shared surface owned by the parent (T3).
- L5 (2026-12-11): T2 done. Android generated `ApiMovimientosPostRequest` only carries Gasto fields, so a hand-written Retrofit `MovimientosManualApi` posts the generated AnyOf/AnyOf1 variants (MockWebServer asserts the exact JSON). Delete copy aligned with iOS by the parent. Gaps: no Compose UI tests in the project (screens compile-checked only); copy for field errors and the delete dialog was written by the writers and needs the user's review.
- L6 (2026-12-11): T1 written: unit suite 1101 tests green, 7 UI tests green individually; full UI suite rerun by the parent pending. Mirach.xcodeproj is XcodeGen-generated and git-ignored.
- L7 (2026-12-11): T1 done in 7247586d. First full UI run had 5 failures (Cartolas subidas push: a typed NavigationStack path silently drops links of another type); fixed with AgregarRoute cases, parent removed the two unused route structs, full suite rerun green. Open for the user: copy written by the writers (field errors, delete dialog), no visible confirmation after saving on iOS (Android shows a snackbar). Next: push and PR, after the user's decision.
- L8 (2026-12-11, user): "una por app". PR #367 (feat/ios-registro-manual: iOS + catalog + this doc) and PR #368 (feat/android-registro-manual: Android), both to main with Refs #138, verified no closing reference.
