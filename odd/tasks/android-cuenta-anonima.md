# android-cuenta-anonima

Objective: bring the Android app's sign-in flow to parity with iOS by adopting the anonymous account (ADR-013) and its merge (ADR-014). The API is unchanged.
Branch: `feat/android-cuenta-anonima`. Delivery strategy: `single-pr` (about 1,800 authored lines, over the 400 heuristic; the user chose one PR with the branch as it is).
Test runner: `./gradlew testDebugUnitTest` from `apps/android/` (JVM unit tests; there is no `androidTest`).

## Specs

Scope accepted by the user: «implementación completa», answering «¿Implementamos el flujo completo en Android (1 a 6), o partimos sin la fusión?». The six points are quoted as proposed. The iOS app is the reference for behavior and copy; the copy below is the iOS copy, verbatim.

- **S1** «Sesión: agregar `isAnonymous` a `Session.kt` y persistirlo, porque `/auth/me` no lo devuelve.» A session stored by an earlier version has no such key and loads as not anonymous.
- **S2** «"Continuar sin cuenta": botón en `SignInScreen.kt` con la advertencia de pérdida de datos, que llama a `POST /api/auth/anonimo`. Debe seguir visible aunque no haya proveedores activos; hoy ese estado solo muestra "reintentar".»
  - Button: «Continuar sin cuenta». Warning: «Tus datos quedan solo en este dispositivo. Si borras la app o cambias de teléfono sin vincular una cuenta, los pierdes.» Failure: «No pudimos crear tu cuenta. Inténtalo de nuevo.»
  - Sends `versionTerminos` and `versionPrivacidad` (`LegalDocuments.VERSION`). 429 shows «Demasiados intentos, intenta más tarde»; a rejected key, «La app no está configurada correctamente.»; no connection, «Problema de conexión. Revisa tu conexión e inténtalo de nuevo.»
- **S3** «Vinculación en Perfil: sección "Respalda tus datos" con "Vincular con Google", visible solo si la cuenta es anónima. Un `400` conserva la sesión anónima.»
  - Text: «Vincula tu cuenta para no perder tus datos si borras la app o cambias de teléfono.» Success: «Cuenta vinculada». Failures: «No pudimos vincular la cuenta. Inténtalo de nuevo.» and the connection message.
  - Shown only when Google is available (server capability and a configured web client ID). Closing Google's sheet is not an error. A 401 `SESION_INVALIDA` is left to the expiry relay. No Apple on Android (ADR-006).
- **S4** «Conflicto y fusión: ante un `409 CUENTA_YA_EXISTE`, guardar aparte la sesión anónima, iniciar sesión con la cuenta existente y llamar a `POST /api/cuenta/fusionar`. Requiere un segundo espacio en `EncryptedSessionStore.kt` que el borrado de sesión no toque.»
  - Dialog: «Esa cuenta ya existe» / «Si entras a ella, uniremos los datos de este dispositivo con los de esa cuenta.» / «Entrar y unir datos» / «Cancelar». Cancel sends nothing and keeps the anonymous account.
  - If the anonymous session cannot be parked, the app does not sign in.
  - Perfil section for an ordinary session with a parked one: «Datos de este dispositivo» / «Tienes datos guardados de cuando usaste la app sin cuenta.» / «Unir a mi cuenta». Results: «Datos de este dispositivo unidos a tu cuenta», «No pudimos unir los datos de este dispositivo. Puedes intentarlo de nuevo desde Perfil.», «Esos datos ya no están disponibles.»
  - The merge runs only on an explicit action (ADR-014 §9). Success or `409 ORIGEN_INVALIDO` clears the parked session; any other failure keeps it. After a merge the data screens read again.
- **S5** «"Cerrar sesión": ocultarlo para cuentas anónimas; hoy `PerfilRoute.kt` lo muestra siempre, y una cuenta anónima perdería sus datos.» «Eliminar cuenta» stays.
- **S6** «Tests: unitarios para todo lo anterior. Android no tiene tests de UI (no existe `androidTest`).»

Assumption (mine, not requested): ADR-013 says «Android sigue exigiendo inicio de sesión hasta que adopte el mismo flujo»; that line and the Android README are updated so the docs stay true. `docs/requisitos/` is left as it is (reported to the user as out of scope).

## Tasks

- [x] **T1** S1, S4 (storage and API), S6. Session model, second storage slot, API methods (`anonimo`, `vincular/google`, `fusionar`), `SessionController` state (anonymous flag, parked session, merge). Route: inline. Risk: item 2 (session token storage). Commit: `e3be9a1c`.
- [x] **T2** S2, S6. «Continuar sin cuenta» in `SignInViewModel` and `SignInScreen`. Route: inline. Risk: none. Commit: `8921727b`.
- [x] **T3** S3, S4 (screens), S5, S6. Perfil: link section, existing-account dialog, merge section, sign-out hidden; data screens reload after a merge. Route: inline. Risk: item 2 (replaces and parks the session token). Commit: `49363f26`.
- [x] **T4** Docs: ADR-013 consequence lines, Android README. Route: inline. Risk: none. Commit: the one that holds this line.

Route evidence: the units are not independent (T2 and T3 build on T1's session model and API), so the Writer trigger does not hold; everything is written inline.

## Log

- **L1** (2026-12-05) User request, verbatim: «En esta sesion trabajemos en alinear los flujos de login de Android y Apple. Haz una exploración para revisar que se debe hacer.»
- **L2** (2026-12-05) Exploration: iOS implements ADR-013/014 in full; Android has none of it. Everything else in the auth flow already matches. The generated Retrofit client already declares the three endpoints; no API change is needed.
- **L3** (2026-12-05) User decision, verbatim: «implementación completa».
- **L4** (2026-12-05) Receipt-driven development is off (global), so no native review is started.
- **L5** (2026-12-05) T1 to T3 done test-first: each set of tests failed to compile before its implementation (RED) and passes after it. Mutation probe on T1: making `clear()` also remove the parked session turns the suite red. Suite: `./gradlew testDebugUnitTest` 811 tests, 0 failures (776 after T1); `./gradlew assembleDebug lint` passes.
- **L6** (2026-12-05) Decisions while implementing: the merge and «Entrar y unir datos» run in the view model's scope, not the screen's, so leaving the tab or the account switch cannot cancel a request the server may still complete; a 409 other than `CUENTA_YA_EXISTE` or `ORIGEN_INVALIDO` is a plain failure; a 404 on the link route reuses `SignInUnavailableException` and reloads the providers.
- **L7** (2026-12-05) Not covered: no Compose UI tests exist, so the screens (`SignInScreen`, `PerfilRoute`, `RootRoute`) are checked only by compilation and lint; the flow was not run on an emulator against the API. Pending: one independent verifier over the whole feature (T1 and T3 name item 2).
- **L8** (2026-12-05) Independent verifier over the whole feature: S1 to S6 PASS on unit tests and reading (811 tests, lint clean), no blockers; Compose screens and the real API not run. One advisory fixed: the link request and the session it returns now complete even if the screen goes away (RED then GREEN with `leavingTheScreenWhileTheServerLinksStillStoresTheSessionThatReplacesTheRevokedOne`). Advisories left as they are because iOS behaves the same and changing them is a product decision: a later park overwrites an earlier parked session that was never merged; after a failed «Entrar y unir datos», linking a different Google account leaves a stale parked session that answers «Esos datos ya no están disponibles.»
- **L9** (2026-12-05) User asked to try the flow on the emulator. Run on `emulator-5554` with the Debug build against the local API (0.15.0): the welcome screen shows «Continuar sin cuenta» and its warning; tapping it opens Resumen (`POST /api/auth/anonimo`); after a force-stop and relaunch the app opens signed in; Perfil shows «Eliminar cuenta» and no «Cerrar sesión». Found and fixed there: Perfil drew an empty «Correo» row because an anonymous account answers an empty email (RED then GREEN with `anAccountWithoutAnEmailShowsNoEmailRow`; iOS already hides it). Not run: linking, the existing-account dialog and the merge, because Google sign-in is not configured against the local API. `docs/entorno-local.md` updated.
- **L10** (2026-12-05) User decision, verbatim: «si, abre el PR», answering «¿Abro el PR con la rama tal como está?». One pull request holds every commit of the branch, `e3be9a1c` to this one. Before publishing: `./gradlew testDebugUnitTest assembleDebug lint` exits 0.
