# Apps: overdraft mark and ignoring an income (#139)

App side of rule 15 (overdraft credits, API in #142 / PR #358) plus ignoring an income from the iOS income detail. Thin clients: they only show what the API returns.
Branch `feat/apps-sobregiro`. Delivery: one PR to `main` (`single-pr`). Runners: iOS `MirachTests` / `MirachUITests` (xcodebuild), Android `./gradlew testDebugUnitTest`.

## Specs

- **S1** API already in production: each movement of `GET /api/ingresos/mes` carries `sobregiro: boolean`; generated clients already include it. The grouped bucket detail the apps use (`BucketDetalleMesResponse`) does not carry it: it reads only charges, where an overdraft credit never lands (see L3). `PATCH /api/transacciones/{id}/ignorado` is the existing ignore call (odd/tasks/apps-movimiento-ignorado.md S1).
- **S2** The iOS `Ingreso` model carries `sobregiro`, mapped from the response.
- **S3** The mark on an overdraft income row (iOS), same pattern as «Ignorado»: the visible text «Sobregiro» (color never goes alone), the amount muted, and VoiceOver adds «sobregiro, no cuenta en los totales». A row both ignored and overdraft shows both marks. Bucket rows get no mark: their endpoint has no flag (L3).
- **S4** iOS income detail: tapping an income row offers «Ignorar movimiento» (or «Volver a contarlo» when ignored). After success: notice «Movimiento ignorado» / «Movimiento contado de nuevo» with «Deshacer» (sends the opposite PATCH), the list and the Resumen are read again; the app never recomputes totals. Errors: `404` → «Ese movimiento ya no existe.» and the list reloads; network → «No pudimos actualizar el movimiento. Revisa tu conexión e inténtalo de nuevo.»; other → «No pudimos actualizar el movimiento. Inténtalo de nuevo.»; `401` uses the existing expiry relay. Copy reused from apps-movimiento-ignorado S3-S6.
- **S5** Out of scope: an Android income screen (separate issue), which is also where Android would show overdrafts; search (MOV-06).
- **S6** Tests: mapper, presentation and view model tests in both apps; iOS income ignore covered in `IngresosViewModelTests`. Docs: `docs/catalogo/flujos/inicio-y-movimientos.md` and `apps/ios/README.md` where they describe these rows.

## Tasks

- [x] T1 iOS: S2-S4, S6 — inline — RED (build: `Ingreso` has no member `sobregiro`), GREEN `MirachTests` 1054 passed — commit: 79db4db4
- [x] T2 Android: dropped by L3 (no endpoint it reads carries the flag, no income screen) — no commit
- [ ] T3 Docs (done with T1), PR — inline

## Log

- L1 (2026-12-11, user): "sigamos con el siguiente issues". Picked #139 (engram: next work after #142 rule 15).
- L2 (2026-12-11, user): "si, avanza con esa propuesta" to: iOS mark «Sobregiro» on income rows plus ignore action on an income; both apps map the flag and mark bucket rows defensively; Android income screen out of scope as a separate issue.
- L3 (2026-12-11) Building T1 showed `BucketDetalleMesResponse` has no `sobregiro`: only `GET /api/buckets/{bucket}` (not used by the apps), the income list and the month list carry it. The grouped bucket detail reads only charges, so an overdraft credit can never appear there. The "defensive" bucket mark was dropped in both apps; Android, which reads only that endpoint and has no income screen, has nothing to show. S1-S3, S5 rewritten, T2 dropped.
- L4 (2026-12-11) T1 done: iOS income rows show «Sobregiro» and muted amount; tapping an income opens a confirmation dialog with «Ignorar movimiento»/«Volver a contarlo» (`toggleIgnored(_:)` takes the income because the dialog clears `chosen` on close), notice strip with «Deshacer», reload of the list and the Resumen (`onChanged`). Docs: catalog flow and iOS README. Risk: none (only the income screen and its Resumen hook change).
- L5 (2026-12-11) Commit 79db4db4 holds T1 and docs. Income UI tests (`testTappingTheIncomeCardOpensThatMonthsIncomes`, `testTheIncomesOpenForTheMonthTheSummaryWasOnAndTheSelectorReachesAnEmptyMonth`) pass with the tappable row. The separate issue for the Android income screen was not created: the repo has no YAML Issue Forms and the issue-creation skill forbids a Markdown body; duplicate search (open and closed) found none. Pending: the user's decision on that issue, push and PR.
- L6 (2026-12-11, user): "si" to push and PR. PR #361 opened (base main, `Refs #139`, verified no closing reference).
