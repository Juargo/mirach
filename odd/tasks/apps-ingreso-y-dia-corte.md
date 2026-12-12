# apps-ingreso-y-dia-corte

Objective: issue #141 remainder in iOS and Android: edit the declared income (screen 48, PER-02) and choose the day the month starts (screen 51, PER-08). Branch `feat/apps-ingreso-y-dia-corte`.
Delivery: ask-on-risk. Runners: iOS `xcodebuild ... -only-testing:MirachTests test`; Android `./gradlew testDebugUnitTest`.

## Specs

- **S1 (issue #141, verbatim):** "Falta en ambas plataformas: Editar el ingreso (pantalla 48). Elegir el día de inicio del mes (pantalla 51)." Requirements PER-02, PER-08. Behavior per `docs/catalogo/flujos/ingreso-perfil-y-mes.md` (states «Guardando», recalculation notice, navigation, platform notes).
- **S2 (contract):** both screens save with `PUT /api/perfil/presupuesto`. `perfil` is required in the body, so each screen sends the saved `perfil` (and its `metas` when it is `personalizado`) plus only its own field: `ingresoDeclarado` (positive integer as a string) or `diaCorte` (1 to 28). The other field is left out so it does not change. Current values come from `GET /api/perfil/presupuesto` (`ingresoDeclarado` may be null).
- **S3 (catalog, verbatim):** "Guardando: botón deshabilitado con progreso; sin cambios, el botón está deshabilitado." and "cambiar perfil o día de inicio avisa que cambia todos los meses" (a fixed text under the title, as in Perfil 49, no extra dialog).
- **S4 (catalog, verbatim):** "El día de inicio se elige con un selector de 1 a 28, y cada período se muestra con sus fechas («25 sep – 24 oct»), que entrega el API." Assumption: if no endpoint the apps use gives those dates, the app does not compute them (business calculations live in the API); the writer reports it.
- **S5 (entry and exit, assumption from the catalog navigation):** the apps have no Ajustes tab yet, so both screens open from rows in the Perfil tab next to «Perfil de porcentajes» (49). On success they return to the previous screen and Inicio reloads; a 400 keeps the screen open with what was typed.
- **S6 (docs):** catalog actions table and "pendiente (#141)" notes in `docs/catalogo/flujos/ingreso-perfil-y-mes.md`; app READMEs.

## Tasks

- T1 (S1-S5, iOS) delegated writer (parallel unit with T2, disjoint surface apps/ios) — done, ae212114 (MirachTests 1119 green; 2 new + 2 Perfil UI tests green; independent verifier: S2 pass, shared PUT unchanged for 49/onboarding). Risk: item 3 (shared PUT sender refactor)
- T2 (S1-S5, Android) delegated writer (parallel unit with T1, disjoint surface apps/android) — done, 0c508f56 (testDebugUnitTest, compileDebugKotlin, lint green; MockWebServer asserts exact JSON)
- T3 (S6 catalog) inline by parent — done (structural readback), same commit as this doc

## Log

- L1 (2026-12-12, user): "si, vamos con el #141".
- L2 (2026-12-12): API already supports both fields in `PUT /api/perfil/presupuesto` (PerfilPresupuestoPredefinido / Personalizado, `additionalProperties: false`, `perfil` required; 400 `PerfilErrorResponse {message, code}`, 403 Plus). Screen 49 (change profile) already uses this endpoint in both apps.
- L3 (2026-12-12): S4 partly covered in both apps: no endpoint gives period dates for an unsaved cut-off day (`GET /api/periodos` lists only months under the current day), so screen 51 shows only the 1-28 picker; recorded in the catalog as an API gap. The income cannot be cleared (positive only). Screen notes aligned across apps by the parent; copy written by the writers needs the user's review.
- L4 (2026-12-12, user): "si, haz push y abre la PR". PR #370 to main (Refs #141, verified no closing reference).
