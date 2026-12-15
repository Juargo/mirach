# ayuda-soporte

Objective: #145 without SOP-03. A «Ayuda y soporte» screen in iOS and Android, reached from Perfil, with frequently asked questions (SOP-02, reusing the existing per-bank guide) and a support contact that carries the app version and no financial data (SOP-01). «¿te sirvió?» (SOP-03) and the ADR-011 event infrastructure move to a separate issue.
Branch: `feat/apps-ayuda-soporte`. Delivery strategy: one PR with an iOS commit, an Android commit and a docs commit, like #386. No API change.
Test runners: iOS `xcodebuild test ... -only-testing:MirachTests` (the scheme and destination are in `apps/ios`); Android `./gradlew testDebugUnitTest assembleDebug lint` from `apps/android`.

## Specs

Scope accepted by the user: «Dividir (Recommended)», answering how to scope #145. That option said: "#145 = in-app help screen: FAQ reusing the existing per-bank guide, support contact with app version, version shown. «¿te sirvió?» + EventoProducto table + POST /api/eventos go to a new issue."
Support address accepted by the user: «Gmail actual (Recommended)», "Same address the landing /soporte already publishes" (`apps/landing/src/config.ts`, `CONTACT.email`).

Requirements (`docs/requisitos/requisitos-funcionales-v1.md`):
- SOP-01 «Contacto de soporte desde la app» — «Envía el mensaje con la versión de la app y sin datos financieros salvo que el usuario los adjunte».
- SOP-02 «Preguntas frecuentes y guías» — «Cubren cómo descargar la cartola de cada banco».
- Line 57: with Apple/Google the app may not receive a real email, so «El soporte debe funcionar sin depender de él».

- **S1** Perfil (the Ajustes tab today) gets a row «Ayuda y soporte» that opens the help screen. It sits before the session section (sign out). iOS accessibility identifier and Android testTag: `perfil.ayuda`. It is shown in the loaded state for every account, anonymous included.
- **S2** Help screen, title «Ayuda y soporte», section «Preguntas frecuentes» (SOP-02). The question «¿Cómo descargo mi cartola?» opens the existing per-bank guide (bank list, then steps): the same views/screens the upload screen opens today (`GuiaBancoListView` / `GuiaBancoScreen`), reused, not copied. The other questions show their answer as text on the screen. Copy (mine, adapted from the landing's /soporte FAQ; the user approved the screen, not each string):
  - «¿Cómo descargo mi cartola?» → opens the guide.
  - «¿Qué bancos y archivos son compatibles?» — «Trabajamos con cartolas de BancoEstado, Banco de Chile, BCI y Santander, en formato Excel o PDF, y de Itaú en PDF.»
  - «¿Necesito crear una cuenta?» — iOS: «No. Puedes usar Mirach sin cuenta y después vincularla con Apple desde Perfil, sin perder tus datos.» Android: same with «Google» instead of «Apple».
  - «¿Cómo elimino mi cuenta?» — «En Perfil, toca «<label of the existing delete-account row>» y escribe ELIMINAR para confirmar. Se borran tu cuenta y todos tus datos.» The label is the exact text of the existing row in each app.
  - «¿Qué datos guardan y cómo los protegen?» — «Lo detallamos en la Política de privacidad.», with «Política de privacidad» opening the existing privacy URL constant (`LegalDocuments`).
- **S3** Section «Contacto» (SOP-01): text «¿Tienes un problema o una sugerencia? Escríbenos.», a button «Escribir a soporte» and, below it, the support address as plain text the person can read and copy (selectable on iOS). The button opens the device mail composer (`mailto:`) with:
  - to: the support address (one constant per app, the landing's `CONTACT.email`);
  - subject «Soporte Mirach»;
  - body: two empty lines for the person to write, then `—`, then `Versión de la app: <version> (<build>) · <iOS|Android>`.
  - Nothing else: no user id, email, name, amounts, bank, movements or any other account data (SOP-01 «sin datos financieros»). It does not depend on the account email (line 57).
  - When no mail app can take the `mailto:` (iOS `openURL` reports failure; Android `ActivityNotFoundException`), the screen shows «No encontramos una app de correo. Escríbenos a <address>.» and nothing else happens.
- **S4** Version shown: at the bottom of the help screen, «Versión <version> (<build>)», read at runtime from the same source the API header `X-App-Version` uses (iOS `CFBundleShortVersionString` / `CFBundleVersion`; Android `BuildConfig.VERSION_NAME` / `VERSION_CODE`).
- **S5** Tests (unit, through the public presentation/logic types): the mailto URL (address, subject, body with the version line, correct percent-encoding, and nothing else in it); the version label; the FAQ list (order and texts, the guide question flagged as opening the guide); the Perfil row text. A UI test only if the app already has a matching pattern for Perfil navigation.
- **S6** Docs: `docs/catalogo` documents the help screen (entry from Perfil, FAQ, contact, version) and links it from Ajustes (screen 14).

## Tasks

| Task | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 — iOS help screen, Perfil row, mail and version | S1–S5 | delegated (parallel unit, Writer trigger a) | done: RED (`AyudaContenido` not in scope), GREEN 12 unit tests; MirachTests 1237 passed; UI test `testPerfilOpensAyudaYSoporteWithTheFaqAndTheVersion` passed; parent re-ran the ayuda tests | `ab892a8e` |
| T2 — Android help screen, Perfil row, mail and version | S1–S5 | delegated (parallel unit, Writer trigger a) | done: RED (unresolved `AyudaMessages`), GREEN 8 tests; `testDebugUnitTest assembleDebug lint` passed; parent re-ran the ayuda tests | `09523c76` |
| T3 — Catalogue | S6 | inline (parent) | done: flow `ayuda-y-soporte.md` (screen 52), linked from the index and Ajustes; committed with this document | see git log |
| T4 — New issue for SOP-03 and ADR-011 events; comment on #145 | — | inline | done: issue #388 created with `gh` (user approved); comment on #145 | — |

## Log

- **L1** (2026-12-14, user): «cual ser´ía el siguiente issues?» → recommendation #145 → «ok».
- **L2** (2026-12-14) Mapping: no `EventoProducto` table and no `POST /api/eventos` (ADR-011 §2 designs them, never built); the per-bank guide exists (#134) but is only reachable from the upload screen; Perfil has no help row; neither app shows its version; Android has no URL/mail helper; the only support address is the landing's `CONTACT.email`.
- **L3** (2026-12-14, user): «Dividir (Recommended)» for the scope; «Gmail actual (Recommended)» for the address.
- **L4** (2026-12-14) T2 Android done (`09523c76`). No UI test: no Robolectric/Compose pattern exists for Perfil. The delete label moved into `PerfilMessages.DELETE_ACCOUNT` (same text) so the FAQ quotes it. Risk: none.
- **L5** (2026-12-14) T1 iOS done (`ab892a8e`). The mail fallback message has no automated test on either platform (the simulator has no mail app; XCUITest cannot observe `openURL`). Risk: none.
- **L6** (2026-12-14, user): «si, haz push y abre el PR» → PR #387. «si, crea el issue y comenta en #145» → #388 created with `gh issue create`, #145 commented.
