# Bank guide and «cartola lista» notice (#134)

Objective: screen 17 (per-bank guide, IMP-08) and screen 19 (statement ready notice on the home, IMP-10) in iOS and Android.
Branch: `feat/guia-banco-aviso-cartola`. Delivery: one PR to `main` (`single-pr`). Test runners: Swift Testing via `xcodebuild` (iOS) and JUnit via `./gradlew testDebugUnitTest` (Android).

## Specs

- S1. Screen 19. When a preview finishes («Procesando cartola» ends in the preview) while the upload tab is not the visible tab, the home (Resumen tab) shows a bordered notice «Tu cartola de {banco} está lista» with the action «Revisar ›» (catalog, `docs/catalogo/flujos/subir-cartola.md`, «Éxito»). Assumption: "processing" is the preview step, the slow one; a commit is not announced.
- S2. «Revisar ›» opens the upload tab on that preview, and the notice goes away.
- S3. The notice also goes away when the person opens the upload tab another way, or when that preview is no longer pending (discarded, committed, another file chosen, session ended). It never shows when the preview finished on the upload tab itself.
- S4. Screen 17. Per-bank guide with short steps for Banco de Chile, BancoEstado, BCI, Santander and Itaú (IMP-08: "Cada uno de los cinco bancos tiene una guía con pasos cortos, pensada para usuarios de nivel tecnológico bajo"). The steps come from research and the user validates them before they ship (L3).
- S5. Both apps behave the same and keep their copy mirrored. The catalog describes screens 17 and 19 as built.

## Tasks

- [x] T1 (S1-S3, S5) screen 19 on iOS. Commit: feat(ios) in `git log`. Route: delegated (Writer trigger (a): iOS and Android are independent units with disjoint surfaces, launched together).
- [x] T2 (S1-S3, S5) screen 19 on Android. Commit: feat(android) in `git log`. Route: delegated, same reason.
- [ ] T3 (S4, S5) screen 17 on both apps, after the user validates the steps. Route: decided when the content is validated.
- [ ] T4 (S5) catalog and issue #134. Route: inline.

## Log

- L1 (2026-12-09, user): "arrancá con el 134".
- L2 (2026-12-09, user): for the guide content picked "Los investigo y vos validás (Recomendado)".
- L3: Research (official help pages when available): Banco de Chile has an official page for the Excel download (high confidence). BancoEstado, Santander and Itaú have no official personas step page, so their labels are unverified, and Excel is not confirmed for BancoEstado CuentaRUT or Santander. BCI: the app PDF steps are consistent across official snippets; the web Excel icon is unverified. Waiting for the user to validate against their banks.
- L4: Mapping for screen 19. The upload view model is app-wide on iOS (`AppEnvironment.subir`) and activity-scoped on Android (`RootRoute`), so a preview keeps running when the person switches tab. The home is the Resumen tab. A bordered `Aviso` component exists on both platforms (`Core/Design/Aviso.swift`, `core/design/Aviso.kt`). Tabs switch through `SignedInView.selection` (iOS) and `RootRoute.selectedTab` (Android). No local notifications exist.
- L5: Screen 19 done by both writers. iOS: `readyNotice` on `SubirCartolaViewModel`, fed by `SignedInView` tab changes; 7 new tests, behavioral RED on the announce rule and a mutation check on the clears; `-only-testing:MirachTests` 1004 tests passed. Android: `statementReadyBank` on the view model state, fed by `RootRoute`; 6 new tests, RED and mutation check the same way; `testDebugUnitTest`, `assembleDebug` and `lint` pass. The Android test tag was aligned with iOS (`resumen.avisoCartolaLista`). Not run: UI tests and the notice on a device.
