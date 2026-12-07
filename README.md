# Mirach

Aplicación de finanzas personales que importa cartolas de bancos chilenos (Banco de Chile, BancoEstado, BCI, Santander e Itaú) desde archivos `.xlsx` y `.pdf` (Itaú solo `.pdf`), clasifica los movimientos y muestra un presupuesto **50/30/20** con un semáforo por bucket (Necesidades 50 %, Gustos 30 %, Ahorro 20 %). El API todavía nombra `Deseos` al bucket de Gustos.

Mirach continúa MoneyDiary como producto. Este repositorio contiene el API y la landing, con su historial, y las apps nativas para iPhone (Swift/SwiftUI) y Android (Kotlin/Compose). Las apps son clientes delgados: sus modelos y llamadas se generan desde el contrato OpenAPI. Las decisiones de arquitectura están en [`docs/adr/`](docs/adr/README.md).

## Estructura

| Ruta | Contenido |
|---|---|
| `apps/api` | API Express + TypeScript + Prisma (`@mirach/api`). Contrato en `apps/api/openapi.json`. |
| `apps/landing` | Sitio estático en Astro (`@mirach/landing`). |
| `apps/ios` | App para iPhone en Swift/SwiftUI. Fuera del workspace de pnpm, con su propia cadena de build; ver [`apps/ios/README.md`](apps/ios/README.md). |
| `apps/android` | App para Android en Kotlin/Compose. Fuera del workspace de pnpm, con su propia cadena de build; ver [`apps/android/README.md`](apps/android/README.md). |
| `docs/adr/` | Decisiones de arquitectura (ADRs). |
| `openspec/` | Especificaciones vigentes (proceso SDD). |

## Requisitos previos

- Node.js 22 (versión exacta en [`.node-version`](.node-version)).
- pnpm 11 (`corepack enable` activa la versión declarada en `package.json`).
- Docker, para la base de datos local de pruebas (alternativa con Homebrew en la guía enlazada abajo).

## Comandos

```bash
pnpm install                 # instala las dependencias
pnpm test                    # pruebas unitarias de todos los workspaces
pnpm build                   # build de todos los workspaces
pnpm lint                    # lint de todos los workspaces
pnpm api dev                 # API en http://localhost:3000
pnpm landing dev             # landing en modo desarrollo
```

Las pruebas de integración y e2e del API (`pnpm api test:integration`, `pnpm api test:e2e`) requieren una base de datos PostgreSQL local; ver [`apps/api/docs/local-test-db.md`](apps/api/docs/local-test-db.md).

## Documentación

- [`docs/adr/`](docs/adr/README.md): índice de decisiones de arquitectura.
- [`CLAUDE.md`](CLAUDE.md) y [`AGENTS.md`](AGENTS.md): guía de arquitectura y convenciones para agentes de código.

## Licencia

Por definir. El repositorio aún no incluye un archivo `LICENSE`.
