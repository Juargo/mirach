# Entorno local: API + apps en simulador y emulador

Las builds **Debug** de iOS y Android hablan con el API que corre en esta máquina, no con producción. Las builds **Release** siguen apuntando a `https://mirach-api.onrender.com`.

| Pieza | Valor en Debug |
|-------|----------------|
| URL del API en iOS (simulador) | `http://localhost:3333` (`apps/ios/Config/Debug.xcconfig`) |
| URL del API en Android (emulador) | `http://10.0.2.2:3333` (`apps/android/app/build.gradle.kts`, `buildTypes.debug`) |
| `x-api-key` | `mirach-local-dev-api-key-not-a-secret` (fija, no es un secreto) |
| Base de datos | `mirach_dev` en el Postgres de `apps/api/docker-compose.yml` |

`10.0.2.2` es el `localhost` de la máquina visto desde el emulador de Android. El puerto es 3333 y no el 3000 por defecto para no chocar con otras herramientas que usan el 3000.

La base `mirach_dev` es distinta de `mirach_test`: los tests de integración y e2e borran `mirach_test`, y así no se llevan los datos de desarrollo.

## 1. Crear `apps/api/.env` (una sola vez, a mano)

La escritura de archivos `.env*` está restringida para las herramientas, así que se crea a mano. Ningún valor es secreto: todo es local.

```dotenv
NODE_ENV=development
PORT=3333
DATABASE_URL=postgresql://mirach:mirach@localhost:5432/mirach_dev
DIRECT_URL=postgresql://mirach:mirach@localhost:5432/mirach_dev
API_KEY=mirach-local-dev-api-key-not-a-secret
# Generar con: openssl rand -base64 32. No cambiarla después: los datos cifrados dejan de leerse.
ENCRYPTION_KEY=
# Habilita «Acceso con correo» para la cuenta local del paso 3.
REVIEW_LOGIN_EMAIL=dev@mirach.local
```

## 2. Base de datos (una sola vez)

```bash
pnpm api db:up
docker exec mirach-test-db createdb -U mirach mirach_dev
pnpm api exec prisma migrate deploy
```

Tras traer migraciones nuevas, repetir solo el último comando.

## 3. Cuenta local con datos de ejemplo (una sola vez)

Apple y Google no están configurados en local, así que se entra con correo y contraseña. El script crea la cuenta con el catálogo y una cartola de ejemplo:

```bash
cd apps/api
ALLOW_DESTRUCTIVE_DB=1 REVIEW_LOGIN_PASSWORD='mirach-local-dev-123' pnpm review:create-user
```

En iOS y en Android también sirve «Continuar sin cuenta». Vincular esa cuenta con Google no se puede probar en local, porque Google no está configurado.

## 4. Trabajar

```bash
pnpm api dev      # API con recarga al guardar, en http://localhost:3333
```

- **iOS:** abrir `apps/ios/Mirach.xcodeproj` y Cmd+R sobre un simulador. Si cambió `project.yml` o `Config/`, antes `apps/ios/scripts/generate.sh`.
- **Android:** con el emulador encendido, `cd apps/android && ./gradlew installDebug`, o Run en Android Studio.

Un cambio en el API se ve al repetir la acción en la app. Un cambio en la app se ve al volver a ejecutar; para iterar sobre una pantalla sin recompilar, las previews de SwiftUI en Xcode y Live Edit de Compose en Android Studio.

## Límites

- Un teléfono físico no llega a `localhost` ni a `10.0.2.2`: las builds Debug son para simulador y emulador.
- Las compras de RevenueCat y el inicio de sesión con Apple o Google no funcionan contra el API local sin configurar sus variables.
