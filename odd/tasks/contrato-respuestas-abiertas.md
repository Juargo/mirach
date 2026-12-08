# Open response schemas in the contract (#238)

Objective: responses in `apps/api/openapi.json` stop forbidding unknown keys, so iOS builds generated from now on tolerate additive fields (ADR-005). Branch: `fix/contract-open-responses`. Delivery: `ask-on-risk`, one PR. Runners: `pnpm api test`, `pnpm api openapi:check`, `lint:ci`, `tsc`; iOS `xcodebuild test -only-testing:MirachTests`; Android `./gradlew testDebugUnitTest assembleDebug lint`.

## Specs

- **S1** Option A, user decision ("si" to "¿Lo trabajamos con la opción A?"): the emitter stops writing `additionalProperties: false` on response (output) schemas. Request (input) schemas keep what they have today: closed only where the Zod schema is `.strict()`, which the runtime rejects anyway.
- **S2** Done in `buildOpenApiDocument` (`createDocument` `override` with `io === 'output'`), not schema by schema, so a new response schema is open by default.
- **S3** `oasdiff` still reports the change as compatible, and `openapi:check` is clean with the emitted file committed.
- **S4** iOS and Android clients regenerated from the new contract (`apps/ios/scripts/generate-api.sh`, `apps/android/scripts/generate-api.sh`).
- **S5** iOS test `aFieldTheAppDoesNotKnowStillRejectsThePreviewWhileTheContractForbidsExtras` (`IngestaAPITests.swift`) is inverted: a response with an extra key decodes.
- **S6** ADR-005 states the real rule: a new field is safe only for client builds that tolerate unknown keys (iOS builds generated before this change do not), and how it is checked.
- Out of scope: forcing a minimum app version; builds already installed keep rejecting extras.

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 API emitter + contract | S1-S3 | inline (one dependent chain) | done (RED: new spec listed closed responses; GREEN: 4037 tests, `openapi:check`, `lint:ci` 0 errors, `tsc`; 103 -> 17 closures, all request; oasdiff only in CI) | 8fa08ab9 |
| T2 Regenerated clients + iOS test | S4, S5 | inline | done (iOS guards 103 -> 17; Android unchanged; 991 iOS unit tests pass; new test fails against the old client with the DecodingError) | b28a764f |
| T3 ADR-005 | S6 | inline | done (ADR-005 §4 point 7) | see log |
| T4 Independent verifier | S1-S6 | delegated (Risk item 3: contract others consume) | done: S1, S2, S4-S6 met; S3 oasdiff unverified locally (CI job); no blockers | f350b655 |

## Log

- **L1** (2026-12-08) User request, verbatim: "Hablame más del 238", then "si" to option A.
- **L2** (2026-12-08) Baseline on `main` 1e355fb: 103 `additionalProperties: false` in `openapi.json`, 103 `ensureNoAdditionalProperties` in the iOS generated types; the Android generated serializer already has `ignoreUnknownKeys = true`. zod-openapi 6.0.3 closes every output object by default; its `createDocument` `override` receives `io`.
- **L3** (2026-12-08) Verifier: the `openapi.json` diff only deletes 86 closure lines; stripped of them, baseline and HEAD are identical. The 17 left are request-only (14 inline, 3 `PerfilPresupuesto*` components used only by the update request); no component is shared by a request and a response. iOS keeps exactly 17 guards; Android and landing unchanged. ADR text only adds.
- **L4** (2026-12-08) Advisories accepted, no change: (1) Schemathesis `response_schema_conformance` in DAST no longer flags extra response keys, the intended trade-off; (2) a few response Zod schemas keep `.strict()` server side, which only constrains what the server sends; (3) installed iOS builds still reject extras (out of scope).
- **Next step**: push and PR are the user's call; S3 closes when the PR's `Contract compatibility (oasdiff)` job passes.
