# Bank guide and «cartola lista» notice (#134)

Objective: screen 17 (per-bank guide, IMP-08) and screen 19 (statement ready notice on the home, IMP-10) in iOS and Android.
Branch: `feat/guia-banco-aviso-cartola`. Delivery: one PR to `main` (`single-pr`). Test runners: Swift Testing via `xcodebuild` (iOS) and JUnit via `./gradlew testDebugUnitTest` (Android).

## Specs

- S1. Screen 19. When a preview finishes («Procesando cartola» ends in the preview) while the upload tab is not the visible tab, the home (Resumen tab) shows a bordered notice «Tu cartola de {banco} está lista» with the action «Revisar ›» (catalog, `docs/catalogo/flujos/subir-cartola.md`, «Éxito»). Assumption: "processing" is the preview step, the slow one; a commit is not announced.
- S2. «Revisar ›» opens the upload tab on that preview, and the notice goes away.
- S3. The notice also goes away when the person opens the upload tab another way, or when that preview is no longer pending (discarded, committed, another file chosen, session ended). It never shows when the preview finished on the upload tab itself.
- S4. Screen 17. Per-bank guide with short steps for Banco de Chile, BancoEstado, BCI, Santander and Itaú (IMP-08: "Cada uno de los cinco bancos tiene una guía con pasos cortos, pensada para usuarios de nivel tecnológico bajo"). Entry (L7): an optional link «¿Cómo descargo mi cartola?» on the empty upload screen (`inicial`) opens a list of the five banks; choosing one shows its steps. It never adds a step to the upload, and bank detection from the file (IMP-02) does not change. The steps ship as written below (L6); confidence notes are not shown to the person.
  - Banco de Chile (web): 1. «Entra a Banco en Línea con tu RUT y clave.» 2. «Ve a «Productos» › «Cuentas» › «Consultar» › «Saldos y Movimientos».» 3. «Toca el ícono de descarga, arriba a la derecha de la tabla.» 4. «Elige «Excel».»
  - BancoEstado (web): 1. «Entra a Banca en Línea con tu RUT y clave.» 2. «Ve a «Cuentas» › «Cartola Histórica».» 3. «Elige el período y descarga el archivo; si solo aparece PDF, descarga el PDF.»
  - BCI (app): 1. «Entra a la App Bci con tu clave de internet.» 2. «Toca los tres puntos junto a tu cuenta.» 3. «Elige «Buscar mi cartola histórica».» 4. «Elige el año y el mes, y descárgala.»
  - Santander (web o app): 1. «Entra al sitio privado o a la app con tu RUT y clave.» 2. «Busca «Cartola de Cuenta Corriente».» 3. «Elige el período y descarga el archivo; si solo aparece PDF, descarga el PDF.»
  - Itaú (solo PDF, web): 1. «Entra a Banco en Línea de itau.cl con tu RUT y clave.» 2. «Busca «Cartola histórica».» 3. «Elige «Cuenta corriente» y el período.» 4. «Descarga el PDF.»
- S5. Both apps behave the same and keep their copy mirrored. The catalog describes screens 17 and 19 as built.

## Tasks

- [x] T1 (S1-S3, S5) screen 19 on iOS. Commit: feat(ios) in `git log`. Route: delegated (Writer trigger (a): iOS and Android are independent units with disjoint surfaces, launched together).
- [x] T2 (S1-S3, S5) screen 19 on Android. Commit: feat(android) in `git log`. Route: delegated, same reason.
- [x] T3a (S4, S5) screen 17 on iOS. Commit: feat(ios) guide in `git log`. Route: delegated (Writer trigger (a): iOS and Android are independent units with disjoint surfaces, launched together).
- [x] T3b (S4, S5) screen 17 on Android. Commit: feat(android) guide in `git log`. Route: delegated, same reason.
- [x] T4 (S5) catalog and issue #134. Route: inline. Catalog in the docs commit; the PR closes #134.

## Log

- L1 (2026-12-09, user): "arrancá con el 134".
- L2 (2026-12-09, user): for the guide content picked "Los investigo y vos validás (Recomendado)".
- L3: Research (official help pages when available): Banco de Chile has an official page for the Excel download (high confidence). BancoEstado, Santander and Itaú have no official personas step page, so their labels are unverified, and Excel is not confirmed for BancoEstado CuentaRUT or Santander. BCI: the app PDF steps are consistent across official snippets; the web Excel icon is unverified. Waiting for the user to validate against their banks.
- L4: Mapping for screen 19. The upload view model is app-wide on iOS (`AppEnvironment.subir`) and activity-scoped on Android (`RootRoute`), so a preview keeps running when the person switches tab. The home is the Resumen tab. A bordered `Aviso` component exists on both platforms (`Core/Design/Aviso.swift`, `core/design/Aviso.kt`). Tabs switch through `SignedInView.selection` (iOS) and `RootRoute.selectedTab` (Android). No local notifications exist.
- L5: Screen 19 done by both writers. iOS: `readyNotice` on `SubirCartolaViewModel`, fed by `SignedInView` tab changes; 7 new tests, behavioral RED on the announce rule and a mutation check on the clears; `-only-testing:MirachTests` 1004 tests passed. Android: `statementReadyBank` on the view model state, fed by `RootRoute`; 6 new tests, RED and mutation check the same way; `testDebugUnitTest`, `assembleDebug` and `lint` pass. The Android test tag was aligned with iOS (`resumen.avisoCartolaLista`). Not run: UI tests and the notice on a device.
- L6 (2026-12-09, user): "Dejemos esos pasos tal cual. M´ás adelante los hiremos afinando y corrigiendo. Para usar las gu´ías entonces quiz´ás ser´ía bueno preguntar que banco es el que quiere subir cartola."
- L7 (2026-12-09, user): for where to ask the bank picked "Enlace opcional (Recomendado)": a link «¿Cómo descargo mi cartola?» on the empty upload screen leads to choosing the bank and shows its steps; no extra step for whoever already has the file, and automatic detection stays.
- L8: Screen 17 done by both writers. iOS: `GuiaBanco` + `GuiaBancoView`, link `subir.guide` in the `initial` view, 7 tests; compile-level RED; `-only-testing:MirachTests` 1011 tests passed. Android: `GuiaBanco` + `GuiaBancoScreen`, `offersBankGuide` only on `Inicial`, 7 tests; compile-level RED; `testDebugUnitTest`, `assembleDebug` and `lint` pass. Parent aligned the iOS list header to Android («Elige tu banco para ver los pasos.»), checked the step copy is identical on both, and reran `GuiaBancoTests` (7 passed). Not run: UI tests and a device check of the guide navigation.
