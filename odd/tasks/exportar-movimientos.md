# Export movements to CSV (PRI-04, #327)

`GET /api/movimientos/exportar` returns every movement of the authenticated user as a CSV file. Branch `feat/exportar-movimientos`.
Unblocks #144 (export from the apps).

## Specs

- **S1** PRI-04 verbatim: "El usuario descarga sus movimientos en Excel o CSV. Está disponible en todos los planes, también el gratis (decidido el 23-10-2026)". Format decided: CSV only (L2).
- **S2** Scope: the whole history of the account, including the months outside the free-plan window; no plan check and no `PLAN_PLUS_REQUERIDO` (L2).
- **S3** Isolation: only the caller's movements, filtered by `userId` in the WHERE clause; a user never exports another user's data. Requires `x-api-key` and a valid session; `401` like every protected route.
- **S4** Encrypted fields are decrypted (ADR-009): `descripcion` in clear text. The account number is not exported.
- **S5** File: UTF-8 with BOM, `;` separator, CRLF line ends, `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="mirach-movimientos-YYYY-MM-DD.csv"` (date of the export, UTC). Header row: `Fecha;Descripción;Monto;Bloque;Categoría;Origen;Ignorado`.
- **S6** Columns: `Fecha` as `YYYY-MM-DD`; `Monto` as an integer of pesos with sign (`abono - cargo`: a debit is negative), exact BigInt arithmetic, never `float`; `Bloque` as the user sees it (`Necesidades`, `Gustos` for the API's `Deseos`, `Ahorro`, `Ingreso`); `Categoría` its name or empty; `Origen` the bank or `Manual`; `Ignorado` `Sí` or `No`. Ordered by date, then id. A user without movements gets only the header.
- **S7** Field safety: a text field containing `;`, `"`, CR or LF is quoted with doubled quotes; a text field starting with `=`, `+`, `-`, `@`, tab or CR is prefixed with `'` so a spreadsheet never runs it as a formula. `Monto` is never prefixed.
- **S8** Contract: additive path in `apps/api/openapi.json` (ADR-005); iOS and Android clients regenerated.
- **S9** Tests: CSV unit tests (S5-S7), route test (headers and body), use case, and an integration test with two users and movements in two different months (S2, S3, S4).

## Tasks

- [x] T1 Endpoint, CSV, contract, tests — inline — commit: 8d330821 (clients 034d39e9, docs 5b0130aa)
- [ ] T2 Docs, independent verifier (risk item 2: exposure of decrypted data), PR — inline — commit: —

## Log

- L1 (2026-12-10, user): "sigamos con el siguiente issue" → "si" to #327.
- L2 (2026-12-10, user): "si" to: "¿Avanzo con CSV y todo el historial, sin aplicar la ventana del plan gratis?", with the proposed file details (UTF-8 with BOM, `;`, signed integer amounts, columns fecha, descripción, monto, bloque, categoría, banco o «Manual», ignorado sí/no).
- L3 (2026-12-10) Independent verifier (read-only, sonnet): no blockers; S1-S9 PASS, the int spec NOT VERIFIED locally (no `.env.test`; reviewed statically and expected to pass). It reran the unit suite (4079 passed), `tsc`, `lint:ci` and `openapi:check`. Its probes (empty description, an existing leading `'`, a lone CR, unicode with `;`, a zero amount, a bank name with `;`) are now regression tests. Notes kept as non-blocking: a leading space or a full-width `＝` is not prefixed (Excel reads both as text); `numeroCuenta` is still decrypted in memory for each row but never written.
