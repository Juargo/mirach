# Remaining import errors in the apps (#135)

Objective: screens 21, 22 and 23 of the upload flow in iOS and Android; 12 and 12b are already done, and 37 (card statement) waits for #176.
Branch: `feat/errores-importacion-app`. Delivery: one PR to `main` (`single-pr`), PR #346, forecast about 500 authored lines. Test runners: Swift Testing via `xcodebuild` (iOS) and JUnit via `./gradlew testDebugUnitTest` (Android).

## Specs

- S1. Screen 21, PDF escaneado. When preview or commit answers 400 `PDF_ESCANEADO`, the app shows: «Este PDF es una imagen escaneada y no podemos leer sus movimientos. Descarga la cartola desde la web o la app de tu banco y vuelve a subirla.» There is no «Reintentar»; the only action is «Elegir otro archivo».
- S2. Screen 22, banco no reconocido. When preview or commit answers 400 `BANCO_NO_RECONOCIDO`, the app shows: «No reconocimos el banco de esta cartola. Mirach lee cartolas de Banco de Chile, BancoEstado, BCI, Santander e Itaú.» There is no «Reintentar»; the only action is «Elegir otro archivo». Other generic 400s (structure that does not match the bank, IMP-14) keep showing the server `message` as today.
- S3. Screen 23, cartola ya cargada. When the preview succeeds with `resumen.nuevas == 0` and `resumen.totalFilas > 0`, the app does not show the normal preview: it shows «Esta cartola ya estaba cargada: sus N movimientos ya están en Mirach y no hay nada nuevo que importar.», where N is `resumen.duplicadosDetectados`; when N is 1 it shows «Esta cartola ya estaba cargada: su único movimiento ya está en Mirach y no hay nada nuevo que importar.» There is no «Reintentar» and no way to commit; the only action is «Elegir otro archivo».
- S4. Both apps behave the same and keep their copy mirrored (Android `SubirCartolaMessages` mirrors iOS `SubirCartolaPresentation`).
- S5. `docs/catalogo/flujos/subir-cartola.md` describes the new states, and issue #135 marks 21, 22, 23, 12 and 12b done, leaving 37 pending on #176.

## Tasks

- [x] T1 (S1-S4) iOS. Commit: see `git log` (feat(ios)). Route: delegated (Writer trigger (a): iOS and Android are independent units with disjoint surfaces, each several files and 100+ lines, launched together).
- [x] T2 (S1-S4) Android. Commit: see `git log` (feat(android)). Route: delegated, same reason as T1.
- [ ] T3 (S5) catalog doc done; issue #135 is updated after the PR merges. Route: inline.

## Log

- L1 (2026-12-08, user): "si, arrancá con el 135".
- L2 (2026-12-08, user): approved the proposed copy for 21, 22 and 23 and removing «Reintentar» in the three ("Usar esos textos (Recomendado)"). Figma is no longer used, so the copy is ours.
- L3: Mapping. Both apps send `PDF_ESCANEADO` and `BANCO_NO_RECONOCIDO` to the generic `rejected(message)` path. The preview already reports `esDuplicado` per row and `resumen.nuevas`/`duplicadosDetectados`, but an all-duplicate preview shows the normal summary and a commit ends in «0 movimientos importados». Screens 12 and 12b (`PDF_PROTEGIDO`, `PDF_PASSWORD_INCORRECTA`) are already implemented.
- L4: Android T2 done by its writer (unit tests, assembleDebug and lint green; RED was compile-level only). It noted that S3 reads «sus 1 movimientos» when N is 1.
- L5 (2026-12-08, user): "usá singular cuando es 1 movimiento". S3 rewritten with the singular copy; T1 and T2 reopened for it.
- L6: iOS T1 done by its writer, singular copy included. RED observed per rule with empty stubs, GREEN: `xcodebuild ... -only-testing:MirachTests test` gave 997 tests in 75 suites passed. Android singular copy added inline: RED (1 of 39 failed), then `./gradlew testDebugUnitTest` BUILD SUCCESSFUL. Not run: UI tests on either platform.
- L7: Risk: none. The change widens the ingest 400 mapping shared by preview and commit; the generic-400 path keeps its server message and is pinned by tests in both apps.
- L8: PR #346 CI. android, ios checks and ios shard 2/3 pass. Shards 0 and 1 failed three times on macOS runner capacity (simulator boot timeout, runner not acquired); the first run of shard 1 failed `testACategoryNameThatExistsShowsAFieldErrorAndKeepsWhatWasTyped`. Locally, the UI tests of shards 0 and 1 (`scripts/ui-test-shard.mjs`, same retry as CI) ran 38 tests with 0 failures.
