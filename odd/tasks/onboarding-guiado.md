# onboarding-guiado

Objective: guided first-use onboarding in the iPhone and Android apps (issue #133): monthly income, budget profile, first statement (skippable) and Inicio. The API is unchanged.
Branch: `feat/onboarding-guiado`. Delivery strategy: `ask-on-risk`, chain `stacked-to-main` (the user chose «dos PR» on 2026-12-07): `feat/onboarding-ios` first, then `feat/onboarding-android` on top of it.
Test runners: iOS `xcodebuild -project Mirach.xcodeproj -scheme Mirach -destination 'platform=iOS Simulator,name=iPhone 18 Pro' test` from `apps/ios/` (Swift Testing units in `MirachTests`, XCUITest in `MirachUITests`; run `./scripts/generate.sh` after adding files). Android `./gradlew testDebugUnitTest` from `apps/android/` (JVM unit tests; there is no `androidTest`).

## Specs

Source: issue #133 as revised on 2026-12-07, quoted verbatim. Requirements PER-01 to PER-04 and VIS-07 are in `docs/requisitos/requisitos-funcionales-v1.md:66-69,195`. The iPhone app is built first and is the reference for behavior and copy on Android.

- **S1** «Pantalla de ingreso mensual (01), con la opción «Prefiero que lo calcule la app» para saltarla (PER-02).»
  - PER-02: «Declarar el ingreso mensual neto en pesos chilenos».
  - Contract fact: `PUT /api/perfil/presupuesto` requires `perfil`; `ingresoDeclarado` is a decimal string matching `^\d{1,18}$`, positive, and «left out = unchanged». So the income cannot be saved alone: it travels with the profile in one request (S2).
  - Assumption (mine): the field accepts digits only and shows them with the Chilean thousands separator (`1.200.000`); «Continuar» is enabled only with a positive amount; «Prefiero que lo calcule la app» moves on without an income.
- **S2** «Elección de perfil como paso de primer uso (02) (PER-03, PER-04).»
  - Reuses the cards, copy and distribution bar of the existing profile selector in Perfil. The four profiles are 50/30/20, 65/20/15, 80/10/10 («Salir de deudas») and 90/5/5.
  - Assumption (mine): the profile the server returns is preselected (50/30/20 for a new account) and «Continuar» works without changing it. One `PUT` sends the chosen profile and, when one was declared, `ingresoDeclarado`. A failed save keeps the person on the step with a message and lets them retry. The step can go back to S1.
- **S3** «El recorrido guiado que encadena los pasos para una cuenta nueva: ingreso, perfil, primera cartola (se puede saltar) e Inicio (PER-01).»
  - Assumption (mine): the third step is a screen that invites to upload the first statement with two actions: one closes the onboarding and opens the existing «Subir» tab, the other closes it and leaves the person in Inicio (the empty state of VIS-07, already built). The upload flow itself is not embedded or changed.
- **S4** «El onboarding corre también para quien entra sin cuenta (ADR-013). Una cuenta anónima recién creada siempre lo muestra: la app sabe que es nueva porque ella misma la creó.»
- **S5** «Tras iniciar sesión con Apple o Google, la app deduce si corresponde: lo muestra si la cuenta está vacía (sin ingreso declarado y sin movimientos) y no quedó marcado como visto en ese teléfono. No se toca el API, así que no depende de #238.»
  - «Limitación aceptada: quien saltó todos los pasos y cambia de teléfono lo vuelve a ver.»
  - «Guardar «onboarding completado» en el servidor queda para después de #238.»
  - Assumption (mine): «sin movimientos» is read as `periodos()` returning no months; «sin ingreso declarado» as `ingresoDeclarado == null` in `GET /api/perfil/presupuesto`. «Visto» is stored per user id in plain local storage (a JSON file in Application Support on iPhone, SharedPreferences on Android), and is set when the person leaves the third step by either action, or without showing anything when the account turns out to have data. A launch with a saved session applies the same rule, so an onboarding interrupted by closing the app shows again while the account is still empty. If the two reads fail, the onboarding is not shown and nothing is marked. Linking an anonymous account keeps its user id, so it never starts it again; entering another existing account is a sign-in like any other and follows the rule above.
- **S6** «Actualizar `docs/catalogo/flujos/primer-uso.md`, que todavía marca «Declarar ingreso» y «Elegir perfil» como pendientes de #111 y #110.» Assumption (mine): the READMEs of both apps get a short section on the onboarding, as the other features have.

Out of scope, from the issue: «Pendiente aparte: qué pasa con el ingreso y el perfil elegidos sin cuenta cuando después se une a una cuenta existente (#338).» and editing the income from Ajustes (#141).

Copy (proposed by me and accepted by the user on 2026-12-07, see L9; Figma is no longer used, so there is no design source for screens 01 and 02):

- Step 1: title «¿Cuánto ganas al mes?»; text «Tu ingreso líquido mensual, en pesos. Lo usamos para calcular cuánto de tu plata va a cada bloque.»; field label «Ingreso mensual»; primary «Continuar»; secondary «Prefiero que lo calcule la app» (verbatim from PER-02).
- Step 2: title «Elige tu perfil»; text «Define cuánto de tu ingreso va a Necesidades, Gustos y Ahorro. Puedes cambiarlo cuando quieras en Perfil.»; primary «Continuar»; failure «No pudimos guardar tus datos. Inténtalo de nuevo.»
- Step 3: title «Sube tu primera cartola»; text «Con una cartola de tu banco verás cómo se repartió tu mes.»; primary «Subir cartola»; secondary «Ahora no».
- Progress: «Paso 1 de 3», «Paso 2 de 3», «Paso 3 de 3».

## Tasks

- [x] **T1** S1, S2 (API layer, iPhone). `MirachAPI.ingresoDeclarado()` and `guardarPerfilPresupuesto(_:ingresoDeclarado:)`. Route: inline. RED: 3 adapter tests failing with 501; GREEN after. Risk: none. Commit: `83b28933`.
- [x] **T2** S4, S5 (iPhone). `OnboardingGate`, `FileOnboardingSeenStore`, `SignInViewModel.onAccountCreated`, gate in `SignedInView`. Route: inline. Risk: none. Commit: with T3.
- [x] **T3** S1, S2, S3 (iPhone). `OnboardingViewModel`, `OnboardingView`, `PesoInput`; unit tests and the XCUITest `testANewAccountWithoutSignInWalksTheOnboarding`. Route: inline. Risk: none. Commit: see Log L7.
- [x] **T4** S1, S2 (API layer, Android). `MirachApi.ingresoDeclarado()` and `cambiarPerfilPresupuesto(perfil, ingresoDeclarado)`. Route: inline. RED: 3 of 10 failing; GREEN after. Risk: none. Commit: `09e89adf`.
- [x] **T5** S4, S5 (Android). `OnboardingGate`, `PreferencesOnboardingSeenStore`, `SignInViewModel.onAccountCreated`, gate in `RootRoute`. Route: inline. Risk: none. Commit: with T6.
- [x] **T6** S1, S2, S3 (Android). `OnboardingViewModel`, `OnboardingScreen`, `PesoInput`; JVM unit tests. Route: inline. Risk: item 6 for the Compose screen only (no `androidTest`, and it was not run on an emulator). Commit: see Log L7.
- [x] **T7** S6. `docs/catalogo/flujos/primer-uso.md` and both READMEs. Route: inline.

Route evidence: the iPhone and Android halves are independent in code, but Android copies the behavior and copy settled on iPhone, so they are not launched in parallel and no Writer trigger holds.

## Log

- **L1** (2026-12-07, user): «En esta sesión trabajaremos en el #133 onbording»
- **L2** (2026-12-07) Map of both apps. Root gates: `apps/ios/Mirach/Features/Sesion/RootView.swift:35-38` and `SignedInView.swift:27`; Android `RootRoute.kt` in `Phase.SignedIn`, before `SignedInShell`. Anonymous creation: `SignInViewModel.continueWithoutAccount()` on both. `SessionController.signIn` is the single funnel and has no «new account» signal. Neither app reads or writes `ingresoDeclarado` today; there is no peso input and no local flag store on either platform. Upload is a tab, not a sheet. No `apps/ios/CLAUDE.md` or `apps/android/CLAUDE.md`: gotchas are in each README (screens never use generated types; XcodeGen regenerates the project).
- **L3** (2026-12-07) Contract check in `apps/api/openapi.json`: `PerfilPresupuestoPredefinido` requires `perfil`, so S1 and S2 share one `PUT`.
- **L4** (2026-12-07) iPhone: the first «visto» store used `UserDefaults` and broke `PrivacyManifestTests.declaresNoRequiredReasonApis` (user defaults are a required-reason API). Replaced by a JSON file in Application Support; the privacy manifest is unchanged.
- **L5** (2026-12-07) iPhone: the XCUITest caught the amount shown as «1200000» and then «12.00000»: a `TextField` whose text is rewritten while typing loses the caret and digits. The field is now invisible and a `Text` shows the formatted amount.
- **L6** (2026-12-07) Tests for T2, T3, T5 and T6 were written together with the code, so RED was not observed first; proven by mutation instead (iPhone: dropping the months check and the skip rule failed 2 tests; Android: dropping the months check failed 1). Checks: iPhone 970 unit tests pass, onboarding XCUITest passes; Android `testDebugUnitTest assembleDebug lint` passes (838 tests). Screens 1 to 3 inspected once on the iPhone 18 Pro simulator. Android screen not rendered: the debug build needs the local API.
- **L7** (2026-12-07) Commits: iPhone T2 and T3 in `be442844`; Android T5 and T6, in `4bcadbca`. The whole iPhone UI suite ran on the final code: 56 tests, 0 failures. Receipt-driven development is off (global), so no review was started. Pending: the user's review of the proposed copy and of the third step; the Android screen has not been seen on a device. Not pushed.
- **L8** (2026-12-07) Android seen on the running emulator against the local API: «Continuar sin cuenta» opens step 1, `1200000` shows as `1.200.000`, the save with the income reaches step 3. This closes the gap noted in T6 and L6. The copy is still pending the user's review.
- **L9** (2026-12-07, user, after seeing the texts of the three steps): «Me parecen bien»
- **L10** (2026-12-07, user, asked «¿Lo publico así, en dos PR, o prefieres uno solo?»): «dos PR». The work was rebuilt from `main` as two branches, so the commit ids above are the ones of those branches. Slice 1, `feat/onboarding-ios`: T1, T2, T3 and the catalog doc of T7. Slice 2, `feat/onboarding-android`: T4, T5, T6, the Android line of the catalog and this document.
