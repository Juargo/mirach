# Primer uso: bienvenida, inicio de sesión y onboarding

Entrar con Apple o Google, aceptar los términos al crear la cuenta y llegar al primer resultado en pocos pasos (PER-01).

## Pantallas

| N° | Pantalla | Figma | Requisitos | Alcance |
|---|---|---|---|---|
| 00 | Bienvenida | [`89:180`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=89-180) | AUTH-01, AUTH-02, AUTH-03 | v1.0 |
| 31 | Bienvenida · error de inicio de sesión | [`135:1005`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=135-1005) | AUTH-01, AUTH-02 | v1.0 |
| 01 | Ingreso mensual | [`3:60`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=3-60) | PER-01, PER-02 | v1.0 |
| 02 | Elegir perfil | [`3:63`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=3-63) | PER-03, PER-04 | v1.0 |
| 11 | Inicio · estado vacío | [`90:322`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=90-322) | VIS-07 | v1.0 |

El tercer paso del onboarding (primera cartola, se puede saltar) es el flujo [Subir una cartola](subir-cartola.md); el cuarto es el [Inicio](inicio-y-movimientos.md).

## Endpoints

| Método | Ruta | Cuándo se llama | Códigos relevantes |
|---|---|---|---|
| GET | `/api/auth/capabilities` | Al abrir la bienvenida (solo `x-api-key`) | 200, 401 |
| POST | `/api/auth/apple/token` | Tras autorizar con Apple | 200, 400, 401, 404, 429, 503 |
| POST | `/api/auth/google/token` | Tras autorizar con Google | 200, 400, 401, 404, 429, 503 |
| GET | `/api/auth/me` | Al iniciar la app con token guardado | 200, 401 |
| GET | `/api/perfil/presupuesto` | Al entrar con una cuenta que no hizo el onboarding en este teléfono (para saber si declaró ingreso) y al abrir el onboarding (perfil guardado) | 200, 401 |
| GET | `/api/periodos` | Junto con el anterior, para saber si la cuenta tiene movimientos | 200, 401 |
| PUT | `/api/perfil/presupuesto` | Al continuar desde «Elegir perfil» | 200, 400, 401, 403 |
| POST | `/api/eventos` | Al mostrarse cada paso del onboarding (`onboarding_paso`, ADR-011 §2, #389) | 204, 400, 401 |

## Acciones

| Acción | Endpoint | Cuerpo | Éxito | Fallo |
|---|---|---|---|---|
| Continuar con Apple | `POST /api/auth/apple/token` | `identityToken` (JWT de la autorización nativa), `nonce` (valor crudo; a Apple se le entrega su SHA-256 en hexadecimal), `nombre` (solo en la **primera** autorización; omitir o `null` después), `versionTerminos` y `versionPrivacidad` (lo que se acepta al continuar, AUTH-03) | 200 `{token, userId, expiresAt}`: guardar la sesión; cuenta nueva → onboarding, cuenta existente → Inicio | 401 opaco: «No se pudo iniciar sesión»; red, 400 o 503: pantalla 31; 404 Apple no está activo: ocultar el botón y reconsultar capacidades; 429 «Demasiados intentos, intenta más tarde» |
| Continuar con Google | `POST /api/auth/google/token` | `idToken` (Google Sign-In nativo o Credential Manager), `versionTerminos` y `versionPrivacidad` | 200 igual que Apple | Igual que Apple |
| Cancelar la hoja del proveedor | Ninguno | — | Vuelve a la bienvenida sin mensaje (AUTH-01, AUTH-02) | — |
| Reintentar capacidades | `GET /api/auth/capabilities` | Solo `x-api-key` | Muestra los botones activos | Error de red: «Reintentar» |
| Declarar ingreso o saltar (pantalla 01) | Ninguno todavía: el ingreso viaja con el perfil | — | «Continuar» (solo con un monto mayor que cero) o «Prefiero que lo calcule la app» pasan a elegir perfil | — |
| Elegir perfil (pantalla 02) | `PUT /api/perfil/presupuesto` | `perfil` (el contrato lo exige siempre) e `ingresoDeclarado` como texto decimal si se declaró. No se envía nada si se saltó el ingreso y el perfil es el que ya tiene la cuenta | Pasa a la primera cartola | Se queda en el paso: «Problema de conexión. Revisa tu conexión e inténtalo de nuevo.» o «No pudimos guardar tus datos. Inténtalo de nuevo.» |
| Registrar el paso mostrado (ADR-011 §2, #389): cada vez que aparece un paso, también al volver con «Atrás» | `POST /api/eventos` | `{"eventos": [{"nombre": "onboarding_paso", "ocurridoEn": "<ISO-8601>", "propiedades": {"paso": "ingreso"\|"perfil"\|"cartola"}}]}` | 204, sin cambios en pantalla | El evento se pierde, sin reintento ni aviso |
| Primera cartola | Ninguno | — | «Subir cartola» cierra el onboarding y abre [Subir una cartola](subir-cartola.md); «Ahora no» lo cierra y deja a la persona en Inicio. Las dos lo marcan como visto | — |

Visibilidad de los botones: «Continuar con Apple» si `appleLoginEnabled`, solo en iPhone (ADR-006); «Continuar con Google» si `googleLoginMobileEnabled`. `googleLoginEnabled` es el flujo web y no se usa. El 401 de los endpoints de token es opaco a propósito: la app no distingue token inválido de cuenta no resoluble.

## Estados

- **Cargando capacidades**: los botones no se muestran todavía.
- **Sin proveedores activos** (banderas en `false`): «El inicio de sesión no está disponible por ahora» con «Reintentar».
- **Autenticando**: botones deshabilitados con progreso; evita envíos dobles.
- **Error de inicio de sesión** (pantalla 31): solo ante una falla real (red o proveedor), pide revisar la conexión e intentar de nuevo. No afirma que no se creó una cuenta, como sí hace Figma, porque tras un timeout la app no puede saberlo. Si falla Apple y Google está disponible, agrega «Si sigue sin funcionar, prueba con Google.», como Figma. Una falla de Google no sugiere Apple: Figma no lo define.
- **Decidiendo si corresponde el onboarding**: progreso, sin pestañas ni onboarding, mientras se leen el ingreso declarado y los meses con movimientos. Solo ocurre la primera vez que una cuenta entra en ese teléfono.
- **Onboarding** (pantallas 01 y 02 y el paso de primera cartola): tres pasos con «Paso N de 3» y «Atrás». El perfil que tiene la cuenta viene seleccionado (50/30/20 en una cuenta nueva).
- **Inicio vacío** (pantalla 11): sin datos, invita a subir la primera cartola y no muestra porcentajes vacíos.

## Navegación

- Entrada: arranque sin sesión o con sesión rechazada por `GET /api/auth/me`; cualquier 401 `SESION_INVALIDA`; cerrar sesión o eliminar la cuenta.
- Salida: onboarding (01 → 02 → [subir cartola](subir-cartola.md) o saltar) → [Inicio](inicio-y-movimientos.md).

## Cuándo se muestra el onboarding

Decidido el 07-12-2026 (#133). El API no guarda «onboarding completado»; eso queda para después de #238.

- Una cuenta recién creada con «Continuar sin cuenta» lo muestra siempre: la app sabe que es nueva porque ella misma la creó.
- Cualquier otra cuenta (Apple, Google o una sesión guardada) lo muestra si está vacía, es decir sin ingreso declarado y sin movimientos, y no quedó marcada como vista en ese teléfono.
- Una cuenta con datos se marca como vista sin mostrarlo, así los siguientes arranques no leen nada.
- Se marca como visto al salir del último paso. Si la app se cierra antes, vuelve a aparecer mientras la cuenta siga vacía.
- Si la lectura falla, se muestra la app sin onboarding y no se marca nada.
- Limitación aceptada: quien saltó todos los pasos y cambia de teléfono lo vuelve a ver.
- Pendiente aparte (#338): qué pasa con el ingreso y el perfil elegidos sin cuenta cuando después se une a una cuenta existente.

## Notas por plataforma

- iPhone: «Iniciar sesión con Apple» usa `AuthenticationServices`. Apple entrega el nombre solo la primera vez: hay que enviarlo en ese primer `POST`; si ese intento falla antes de llegar al API, el nombre se pierde y la persona lo corrige después. El correo puede ser un reenvío privado de Apple. El `nonce` se genera por intento. «Continuar con Google» usa Google Sign-In con el cliente OAuth iOS (`GIDClientID` en `project.yml`, el mismo valor que `GOOGLE_CLIENT_ID_IOS` en el API); la app cierra la sesión de Google apenas obtiene el `idToken`. Los botones de Apple y Google tienen igual jerarquía visual.
- iPhone: «visto» se guarda en un archivo de Application Support, no en `UserDefaults`, porque el manifiesto de privacidad no declara APIs con motivo requerido.
- Android: Google con Credential Manager; no se ofrece Apple (ADR-006). «Visto» se guarda en las preferencias `onboarding`. El progreso del onboarding va en la barra superior, con la flecha de volver.
