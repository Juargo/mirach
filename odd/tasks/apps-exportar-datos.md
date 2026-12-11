# Apps: export my data (PRI-04, #144)

App side of PRI-04 in iOS and Android, on top of `GET /api/movimientos/exportar` (#327, PR #356, in production since 2026-12-11).
Branch `feat/apps-exportar-datos`. Account deletion (AUTH-05) of the same issue is already done.

## Specs

- **S1** API in production: `GET /api/movimientos/exportar` returns `200` with `Content-Type: text/csv; charset=utf-8` and a CSV body (every movement of the user, on every plan); `401` follows the existing session-expiry relay. The generated clients already include it (iOS `.csv(HTTPBody)`, Android `Response<String>`).
- **S2** Where: a row "Exportar mis datos" in Perfil, next to "Eliminar cuenta" (above it), with the secondary text "Descarga tus movimientos en un archivo CSV.".
- **S3** What it does: downloads the CSV into a temporary file named `mirach-movimientos-YYYY-MM-DD.csv` (the current UTC date) and opens the system share sheet with that file (iOS share sheet; Android `ACTION_SEND` chooser with `text/csv` through a `FileProvider`). The bytes are written as received: the BOM and the accents must survive. The temporary file is deleted when the share sheet closes, and leftovers are removed the next time an export starts.
- **S4** While downloading: the row shows a progress indicator, is disabled, and its accessibility value says "Preparando el archivo…". A second tap does nothing.
- **S5** Errors: network failure → "No pudimos exportar tus datos. Revisa tu conexión e inténtalo de nuevo."; any other failure → "No pudimos exportar tus datos. Inténtalo de nuevo."; both shown in the same notice style Perfil already uses, and the row becomes enabled again. `401` → existing relay, no message.
- **S6** Thin client: the app never parses or edits the CSV; it saves and shares it as is.
- **S7** Tests: API adapter (200 returns the exact bytes including the BOM, 401 relay, other status), view model (success hands a file to share, the busy state, network and other failures, no double request). iOS: one UI test through the stub client that taps the row and sees the share sheet (or the stub's equivalent signal). Copy mirrored verbatim between the apps.
- **S8** Docs: `docs/catalogo/flujos/importaciones-y-cuenta.md` (the "Exportar mis datos" action row and the pending line), the iOS README Perfil section if it lists the actions, and the Android README if it lists them.

## Tasks

- [x] T1 iOS: S2-S7 — delegated writer (parallel with T2: independent unit, disjoint surface `apps/ios/**`, several files) — commit: bb6e05f1
- [x] T2 Android: S2-S7 — delegated writer (parallel with T1: independent unit, disjoint surface `apps/android/**`, manifest and FileProvider included) — commit: 8c7bc5d2
- [ ] T3 Docs S8, suites, PR — inline — commit: —

## Log

- L1 (2026-12-11, user): "sigamos con el siguiente issue" → "oka" to #144 with the proposal: a row "Exportar mis datos" in Perfil next to "Eliminar cuenta"; download the CSV to a temporary file and open the system share sheet; the file is deleted afterwards; a progress indicator while downloading; an error notice with retry; 401 through the usual relay; adapter and view model tests in both apps, and an iOS UI test through the stub.
- L2 Copy not dictated by the user (secondary text, "Preparando el archivo…", the two error messages) was written by the parent following the existing app wording; the user can change it in review.
- L3 (2026-12-11) T2 report: the generated `Response<String>` goes through `ScalarsConverterFactory`, whose `ResponseBody.string()` drops the BOM, so a hand-declared `MovimientosExportApi` returns raw bytes (precedent `CuentaApi`); a test asserts EF BB BF and the accents. Android keeps the file until the next export (it cannot know when the target app finished reading). FileProvider checked by the parent: `exported=false`, `grantUriPermissions=true`, paths limited to `cache/exports/`. Not run on a device or emulator.
- L4 (2026-12-11) T1 report: `MirachTests` 1046 passed; UI test `testExportingTheDataOpensTheShareSheet`. The parent removed its assert on the system identifier `ShareSheet.RemoteContainerView` (iOS 27 locally, CI runs iOS 26) and kept `perfil.export.share`; reran the unit suite and that UI test: passed.
