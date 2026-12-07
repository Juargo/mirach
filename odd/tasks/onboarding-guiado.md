# onboarding-guiado

Objective: guided first-use onboarding in the iPhone and Android apps (issue #133): monthly income, budget profile, first statement (skippable) and Inicio. The API is unchanged.
Branch: `feat/onboarding-guiado`. Delivery strategy: `ask-on-risk` (forecast about 1,800 authored lines, about 900 per platform; over the 400 heuristic, so the chain strategy is asked when the user asks to publish).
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
  - Assumption (mine): «sin movimientos» is read as `periodos()` returning no months; «sin ingreso declarado» as `ingresoDeclarado == null` in `GET /api/perfil/presupuesto`. «Visto» is stored per user id in plain local storage (UserDefaults on iPhone, SharedPreferences on Android), and is set when the person leaves the third step by either action. A launch with a saved session applies the same rule, so an onboarding interrupted by closing the app shows again while the account is still empty. If the two reads fail, the onboarding is not shown and nothing is marked. Linking an anonymous account, merging and switching accounts never start it.
- **S6** «Actualizar `docs/catalogo/flujos/primer-uso.md`, que todavía marca «Declarar ingreso» y «Elegir perfil» como pendientes de #111 y #110.» Assumption (mine): the READMEs of both apps get a short section on the onboarding, as the other features have.

Out of scope, from the issue: «Pendiente aparte: qué pasa con el ingreso y el perfil elegidos sin cuenta cuando después se une a una cuenta existente (#338).» and editing the income from Ajustes (#141).

Proposed copy (mine, pending the user's review; Figma is no longer used, so there is no design source for screens 01 and 02):

- Step 1: title «¿Cuánto ganas al mes?»; text «Tu ingreso líquido mensual, en pesos. Lo usamos para calcular cuánto de tu plata va a cada bloque.»; field label «Ingreso mensual»; primary «Continuar»; secondary «Prefiero que lo calcule la app» (verbatim from PER-02).
- Step 2: title «Elige tu perfil»; text «Define cuánto de tu ingreso va a Necesidades, Gustos y Ahorro. Puedes cambiarlo cuando quieras en Perfil.»; primary «Continuar»; failure «No pudimos guardar tus datos. Inténtalo de nuevo.»
- Step 3: title «Sube tu primera cartola»; text «Con una cartola de tu banco verás cómo se repartió tu mes.»; primary «Subir cartola»; secondary «Ahora no».
- Progress: «Paso 1 de 3», «Paso 2 de 3», «Paso 3 de 3».

## Tasks

- [ ] **T1** S1, S2 (API layer, iPhone). `MirachAPI` reads `ingresoDeclarado` and can send it together with the profile; adapter test with the fake transport; the existing selector keeps sending only `perfil`. Route: inline.
- [ ] **T2** S4, S5 (iPhone). Local «visto» store, the rule that decides whether the onboarding shows, and its hooks in sign-in, launch and the signed-in root. Route: inline.
- [ ] **T3** S1, S2, S3 (iPhone). The three steps, the peso field and the flow; unit tests of the view model and one XCUITest of the whole path. Route: inline.
- [ ] **T4** S1, S2 (API layer, Android). Same as T1 on `MirachApi`, `GeneratedMirachApi` and the PUT shim. Route: inline.
- [ ] **T5** S4, S5 (Android). Same as T2. Route: inline.
- [ ] **T6** S1, S2, S3 (Android). Same as T3 with JVM unit tests. Route: inline.
- [ ] **T7** S6. `docs/catalogo/flujos/primer-uso.md` and both READMEs. Route: inline.

Route evidence: the iPhone and Android halves are independent in code, but Android copies the behavior and copy settled on iPhone, so they are not launched in parallel and no Writer trigger holds.

## Log

- **L1** (2026-12-07, user): «En esta sesión trabajaremos en el #133 onbording»
- **L2** (2026-12-07) Map of both apps. Root gates: `apps/ios/Mirach/Features/Sesion/RootView.swift:35-38` and `SignedInView.swift:27`; Android `RootRoute.kt` in `Phase.SignedIn`, before `SignedInShell`. Anonymous creation: `SignInViewModel.continueWithoutAccount()` on both. `SessionController.signIn` is the single funnel and has no «new account» signal. Neither app reads or writes `ingresoDeclarado` today; there is no peso input and no local flag store on either platform. Upload is a tab, not a sheet. No `apps/ios/CLAUDE.md` or `apps/android/CLAUDE.md`: gotchas are in each README (screens never use generated types; XcodeGen regenerates the project).
- **L3** (2026-12-07) Contract check in `apps/api/openapi.json`: `PerfilPresupuestoPredefinido` requires `perfil`, so S1 and S2 share one `PUT`.
