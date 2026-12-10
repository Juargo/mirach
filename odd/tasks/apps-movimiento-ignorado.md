# Apps: ignored movements (MOV-04, #139)

App side of MOV-04 in iOS and Android, on top of the API delivered in #158 (PR #353). Only the ignored-movement half of #139; overdrafts (#142) stay out.
Branch `feat/apps-movimiento-ignorado`. Both apps are thin clients: they never compute totals, they only show what the API returns.

## Specs

- **S1** API already in production: `PATCH /api/transacciones/{id}/ignorado` with body `{ "ignorado": true|false }` returns `200 { id, ignorado }`; `404` when the movement does not exist or is not the caller's ("La transacción no existe o no pertenece al usuario autenticado."); `400 BODY_INVALIDO` on a bad body; `401` follows the existing session-expiry relay. Each movement of `GET /api/buckets/{bucket}/detalle` and `GET /api/ingresos/mes` carries `ignorado: boolean`. The generated clients already include both.
- **S2** The app movement models (`MovimientoBucket` in both apps, `Ingreso` on iOS) carry `ignorado`, mapped from the response.
- **S3** Where the action lives: inside the sheet that already opens from "Mover" (Movimientos tab) and from tapping a row (bucket detail), as an action separate from choosing a category. Label "Ignorar movimiento" when the movement counts, "Volver a contarlo" when it is ignored. No new button on the rows.
- **S4** The mark on an ignored row: a visible text "Ignorado" (color never goes alone) and the amount in the muted foreground color. The accessibility label of the row adds "ignorado, no cuenta en los totales".
- **S5** After the toggle succeeds: the sheet closes, a notice "Movimiento ignorado" (or "Movimiento contado de nuevo" when unmarking) with "Deshacer", where "Deshacer" sends the opposite PATCH. The three bucket panes, Resumen and Categorías reload. The app never recomputes totals.
- **S6** Errors: `404` closes the sheet, shows "Ese movimiento ya no existe." and reloads the list (same as reclassify). Network failure: "No pudimos actualizar el movimiento. Revisa tu conexión e inténtalo de nuevo." Any other failure: "No pudimos actualizar el movimiento. Inténtalo de nuevo." `401` uses the existing expiry relay.
- **S7** iOS income detail (`IngresosView`) shows the S4 mark on ignored incomes, with no action. Android has no income screen; adding one, and an ignore action on incomes, are out of scope.
- **S8** Tests: view model and API client tests in both apps (mark, unmark, undo, 404, network failure, the mark in the row label). iOS: one UI test through the stub client, so `StubLedger` keeps an ignored state per entry. Copy is mirrored verbatim between the apps.
- **S9** Docs: `docs/catalogo/flujos/inicio-y-movimientos.md` (actions table "Ignorar un movimiento", the row descriptions, remove the #139 pending line for ignored movements), `docs/catalogo/README.md` if gap 22 is still listed, and `apps/ios/README.md` (bucket detail section and what MirachUITests covers).

## Tasks

- [x] T1 iOS: S2-S8 — delegated writer (parallel with T2: independent unit, disjoint surface `apps/ios/**`, several files) — commit: 2e6d2ba2
- [x] T2 Android: S2-S6, S8 — delegated writer (parallel with T1: independent unit, disjoint surface `apps/android/**`, several files) — commit: 26dd93e6
- [ ] T3 Docs S9 (done), suites (iOS MirachTests 1035 passed, Android testDebugUnitTest passed), PR pending — inline — commit: docs below

## Log

- L1 (2026-12-10, user): "sigamos con el siguiente issue" → accepted #139 limited to ignored movements ("si").
- L2 (2026-12-10, user): "si" to: "¿Te parece bien poner la acción dentro de la hoja de reclasificar?", with the proposal of S3-S7 (mark as text "Ignorado" plus muted amount, notice with "Deshacer", reload panes and Resumen, iOS income shows the mark without action, Figma screen 47 not used as reference since Figma is no longer used).
- L3 Route evidence: explorer map (2026-12-10) shows Movimientos and the bucket detail share `MovimientoBucket` and the reclassify sheet in each app; no swipe or context menu exists; Android has no income screen nor UI tests; iOS has `StubLedger` and XCUITest.
- L4 (2026-12-10) T2 writer report: action is a TextButton under "Guardar" in the sheet footer; `Undo` became a sealed interface (`Move`, `Ignore`); a failed reload after ignoring reuses "No se pudo actualizar la lista.". Observed by the writer: `./gradlew testDebugUnitTest` passes (one known-flaky `ResumenViewModelTest` 401 test failed once and passed on rerun), `assembleDebug lint` passes. Diff checked against the surface by the parent.
- L5 (2026-12-10) T1 writer report: action in the sheet footer below "Guardar" (`detalle.sheet.ignore`), `marcarIgnorado` reuses `ReclasificarError.movementNotFound`, `StubLedger` keeps the flag and skips ignored entries in totals; new UI test `testIgnoringAMovementMarksItsRowAndUndoCountsItAgain` and 4 existing Movimientos/reclassify UI tests pass. Parent spot check: `MirachTests` 1035 tests passed. Docs (S9) written inline by the parent.
