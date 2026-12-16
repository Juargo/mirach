# CI Postgres image off anonymous Docker Hub (#400)

Objective: the `integration` and `dast` jobs pull Postgres without anonymous Docker Hub downloads, pinned by digest (issue #400). Branch `ci/postgres-ecr-public`. Delivery: `single-pr` (forecast ~20 authored lines). Runner: GitHub Actions (`integration`, `dast`) plus `actionlint`.

## Specs

- **S1** — Issue #400: "Los jobs `integration` y `dast` no descargan imágenes de Docker Hub de forma anónima." Option chosen: "Mirror público fuera de Docker Hub: usar la misma imagen oficial desde `public.ecr.aws/docker/library/postgres:16-alpine`" (recommended in the issue; the user replied "vamos con el #400").
- **S2** — Issue #400: "fijar la imagen por digest (`@sha256:...`), igual que las actions están fijadas por SHA."
- **S3** — Issue #400: "Las dos suites pasan con la imagen nueva (misma versión mayor de Postgres, 16)."

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 — Swap both service images to ECR Public by digest; comment how to refresh | S1–S3 | inline | done (CI run pending) | see git log |

Route evidence: one small CI edit, no writer reason.
Risk: item 5 (CI).

## Log

- **L1** (2026-12-16, user): "vamos con el #400"
- Evidence: `16-alpine` index digest is `sha256:32d89e53fae4fdd5b1dfc4d5b3bab30ddc63bc11828467ac89f80e4fcb9ae585` on both `public.ecr.aws/docker/library/postgres` and Docker Hub `library/postgres` (registry HEAD, 2026-12-16): same official image. Dependabot covers only `npm` and `github-actions`, so the digest is refreshed by hand.
- Local: the pinned ECR reference pulls and runs `postgres (PostgreSQL) 16.16`; actionlint clean.
- Verifier (2026-12-16): S1, S2 met; S3 pending CI; no blockers. Tag+digest form for service images to be confirmed by the first CI run.
