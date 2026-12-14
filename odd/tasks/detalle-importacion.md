# detalle-importacion

Objective: screen 46, the detail of one import (#143, IMP-09, IMP-22): what a statement brought in, before deleting it. Needs a new API endpoint, then the screen in iOS and Android.
Branch: `feat/apps-detalle-importacion` (API slice), then a second branch for the apps. Delivery strategy: two PRs, like #146 (API first, apps after it is merged and the clients regenerated).
Test runners: `pnpm api test` (vitest) from the root; iOS `xcodebuild test ... -only-testing:MirachTests`; Android `./gradlew testDebugUnitTest assembleDebug lint`.

## Specs

Scope accepted by the user: «ve con la recomendación», answering «¿Voy con la recomendación (endpoint nuevo con los movimientos de la importación, más la pantalla en las dos apps) o con el detalle simple?». The recommendation, as proposed:

> que el detalle muestre lo que la lista no puede mostrar, es decir, **los movimientos que trajo esa cartola**, con fecha, descripción, monto y categoría. Además, un resumen (período que cubre, total de gastos y de ingresos) y el botón «Eliminar importación». Así la persona puede ver qué va a borrar antes de borrarlo, que es lo que le da sentido a IMP-22. Esto exige un endpoint nuevo en el API, `GET /api/ingestas/{id}` con sus movimientos, y después la pantalla en iOS y Android. Serían dos PRs, como con el #146.

- **S1** `GET /api/ingestas/{id}`: one import of the authenticated user, with the fields of the list item, a summary (period covered, total spent, total income) and its movements (date, description, amount, category). Money as exact integers, never float.
- **S2** Isolation (RNF-SEC-006): another user's import, or an unknown id, answers 404 with the same body as `DELETE /api/ingestas/{id}`. Integration test with two users.
- **S3** Contract: additive operation in `openapi.json`; iOS and Android clients regenerated.
- **S4** Apps: tapping a row of the uploaded statements list (screen 45) opens the detail: summary, the movements, and «Eliminar importación» with the same confirmation and behavior as the list. After deleting, it goes back to the list, which no longer shows that import.
- **S5** A FALLIDA import has no movements: the detail shows its state and failure reason, without an empty movement list pretending success.

- **S6** Screen copy and states (mine, derived from the list's existing copy so both screens speak alike; the user approved the screen, not each string):
  - Title «Detalle de la cartola». Header: bank (`banco`, or «Banco no identificado»), file name, upload date, state word («Procesada» / «Fallida»).
  - PROCESADA summary: «Período» `desde`–`hasta` (short dates; one date when equal), «Movimientos» count (the list's count wording), «Cargos» and «Abonos» as money (`totalCargos`, `totalAbonos`; exact, parsed with the app's existing money parser, never Double).
  - Movements: one row each with date, description, amount (cargo as an expense, abono as income, as the Movimientos screen shows them), and the category name, or «Sin categoría» when null; the existing marks for `ignorado`, `traspaso` and `sobregiro`. No «Mover» action here: the detail only shows.
  - FALLIDA: header plus «Esta cartola no se pudo procesar.» and the reason (`motivoFallo`) when present; no summary and no empty movement list.
  - «Eliminar cartola» button (destructive), with exactly the list's confirmation text and behavior. On success the detail closes and the list no longer shows that import (the list's own deletion path, reused). A 404 on delete or on load shows «Esta cartola ya no existe.» and closes the detail, refreshing the list.
  - Loading state; connection and server failures reuse the list's failure messages with «Reintentar». An expired session is the existing global relay, never a message here.
  - The list row becomes tappable (whole row, accessible as a button that opens the detail) and keeps its delete actions.

Assumptions (mine, to confirm with the map): the movement item reuses the existing `/api/movimientos` item shape so the apps reuse their row; a manual movement never belongs to an import.

## Tasks

- [x] **T1** S1, S2, S3. API endpoint, contract, iOS and Android clients regenerated. Route: inline. Risk: item 2 (data access by id, isolation) → independent verifier. Checks: 4231 unit tests, tsc, lint:ci, openapi:check (additive, +211 lines), env:example:check, build; mutation (drop `userId` from `buscarPorId`) goes red. Int-spec `test/obtener-ingesta.int-spec.ts` runs in CI. Verifier: S1, S2, S3 PASS, no blockers; its note on the reader JSDoc placement applied. Android's generator merges identical inline schemas under the first name it meets, so the list item type became `IngestaDetalleResponseIngesta`: `CartolasSubidasMapper.kt` updated; Android 1077 tests, assembleDebug, lint; iOS (additive only) builds. Commit: `12143bf5`.
- [x] **T2** S4, S5, S6 in iOS. Checks: MirachTests 1225 passed, UI test target builds; mutation (detail not closing after delete) went red. The UI-test stub moved to `App/StubCartolaDetalle.swift` by the parent. Not looked at in a simulator. Route: delegated (writer trigger: parallel unit with T3, disjoint surface `apps/ios`). Commit: `7031446d`.
- [x] **T3** S4, S5, S6 in Android. Checks: `testDebugUnitTest assembleDebug lint` 1104 tests passed (rerun by the parent); mutation (no `onChange` after delete) went red. «Esta cartola ya no existe.» is a toast. No UI tests exist. Route: delegated (writer trigger: parallel unit with T2, disjoint surface `apps/android`). Commit: `5f65774b`.
- [x] **T4** Docs: screen catalog (screen 46, endpoint), close #143. Route: inline, parent. Commit: the docs commit of this PR.

## Log

- **L1** (2026-12-14) User: «haz la pantalla de detalle». Then, after learning `GET /api/ingestas/{id}` does not exist (the issue said it did) and seeing the two options: «ve con la recomendación».
- **L2** (2026-12-14) Evidence: `openapi.json` has only `delete` on `/api/ingestas/{id}`; `ingesta.routes.ts` mounts only `GET /ingestas` and `DELETE /ingestas/:id`; `GET /api/movimientos` filters only by `periodo`. A read-only explorer is mapping what to reuse.
- **L3** (2026-12-14) Decisions: response `{ ingesta, resumen: { desde, hasta, totalCargos, totalAbonos }, transacciones }`; `ingesta` reuses the list item shape and each movement the `/api/movimientos` item shape. Totals sum every movement the file brought in, marked ones included (they describe the file, not the budget). A FALLIDA import answers 200 with null period, zero totals, no movements; unknown or another user's id is 404 with the DELETE body. Clients are regenerated in the API PR, as with #146 (PR #382).
- **L4** (2026-12-14) PR #385 (API, commit `12143bf5`) merged as `0deb993f` with CI green, integration test included. Apps branch `feat/apps-detalle-importacion-pantalla` from main. S6 added: screen copy derived from the list's existing copy.
