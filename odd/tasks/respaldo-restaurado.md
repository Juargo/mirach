# Tested backup and restore of the production database (#153)

Objective: a backup of production that is proven to restore, decryption included. Branch `feat/respaldo-restaurado`. Delivery: `ask-on-risk`. Runner: `pnpm api test` (Vitest unit), plus a local end-to-end rehearsal against throwaway PostgreSQL 17 clusters.

## Specs

- **S1** — Issue #153: "Tomar un `pg_dump` cifrado de la base de producción. Viene de #105; necesita `DIRECT_URL`."
- **S2** — Issue #153: "Restaurar el respaldo en un ambiente aparte."
- **S3** — Issue #153: "Verificar los datos restaurados, incluido el descifrado con `ENCRYPTION_KEY`."
- **S4** — Issue #153: "Dejar constancia del resultado en este issue."
- **S5** — Scope agreed on 2026-12-17: prepare the procedure and the verification script "sin tocar producción todavía". The production run needs its own authorization, and the owner loads the secrets.

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 — `respaldo:crear` and `respaldo:verificar`, unit specs, runbook, local rehearsal | S1–S3, S5 | inline | done | see git log |
| T2 — Production run by the owner and result in the issue | S1–S4 | owner | done | see git log |

Route evidence: one behavior, no writer reason.
Risk: item 2 (handles production credentials and `ENCRYPTION_KEY`).

## Log

- **L1** (2026-12-17, user): "si, vamos con el #153"
- Assumption: the separate environment is a throwaway local PostgreSQL 17 cluster (socket only, deleted at the end), not a second Supabase project.
- T1 evidence (2026-12-17): RED was the missing module, GREEN is 12 unit tests; full unit suite 4392 passed. Local rehearsal with the real migrations and the sample account: identical content, 32 encryption checks fine. Wrong `ENCRYPTION_KEY`, altered file, edited manifest, bad recipient and foreign `age` identity all exit 1; no temporary cluster or folder left.
- Not rehearsed: the Supabase side (TLS, session pooler, server version) and a restore into an empty Supabase project.
- Independent check (2026-12-17): claims on read-only access, secrets, bad-restore detection, column coverage, schema fidelity and runbook hold. Two blockers, both on interruption: `verificar` could leave the restored folder when the signal reached only the node process, and `crear` left a `.parcial` file. Fixed with `alInterrumpir` (children stopped before cleaning). Recheck by the author with the signal sent only to node: 10 interruptions of `verificar` and 4 of `crear`, all exit 1 with nothing left.
- Next: T2, run by the owner with `apps/api/docs/respaldo-runbook.md`.
- T2 evidence (2026-12-17, owner): `respaldo:crear` against production through the Supabase session pooler with `pg_dump` 17.10 worked on the first try. `respaldo:verificar` on the 2026-12-18T00:55:29Z backup: 17 tables, content identical to the source, every encrypted column and blind index checked with 0 failures, `RESULTADO: correcto`. The first `verificar` attempt failed only because of a mistyped file name (the runbook's `<fecha>` placeholder is a redirection in zsh); the runbook now uses a command that picks the newest backup.
- Still not rehearsed: a restore into an empty Supabase project.
