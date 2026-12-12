# Mirach para iPhone

App nativa (Swift + SwiftUI, iOS 17+) de Mirach. Es un cliente delgado de la API (ADR-046 D9). El estado actual: inicio de sesión con Apple, sesión guardada en el Keychain y y el Resumen del mes (solo lectura): mes, estado global, ingreso, gráfico de distribución del gasto y una fila por bucket, con selector de mes, y una barra de pestañas (Resumen, Movimientos, Agregar, Categorías y Perfil) con «Subir cartola» (dentro de la pestaña Agregar) (T5a: elegir archivo, vista previa, contraseña de PDF y «Subir tal cual»; T5b: «Revisar y editar» con el catálogo de categorías y la reclasificación por fila).

## Qué es XcodeGen y por qué lo usamos

Un proyecto de Xcode (`.xcodeproj`) es un archivo enorme y difícil de revisar en un PR. [XcodeGen](https://github.com/yonaskolb/XcodeGen) lo genera a partir de `project.yml`, que es corto y legible. El `.xcodeproj` está en `.gitignore`: **nunca se edita ni se commitea**; si necesitas cambiar un ajuste del proyecto, edita `project.yml` y regenera. Detalle de la decisión en [ADR-048](../../docs/adr/ADR-048-base-app-iphone.md).

## Requisitos

- Xcode (desde la App Store) con el simulador de iOS instalado.
- XcodeGen: `brew install xcodegen`.

## Generar y abrir el proyecto

```bash
cd apps/ios
./scripts/generate.sh      # equivale a `xcodegen generate`
open Mirach.xcodeproj
```

Vuelve a generar cada vez que cambie `project.yml` o agregues/borres archivos fuente.

## Ejecutar en el simulador

1. En Xcode, arriba elige el esquema `Mirach` y un destino, por ejemplo `iPhone 18 Pro`.
2. Pulsa Cmd+R (Run).

Las builds Debug hablan con el API local (`http://localhost:3333`), que debe estar corriendo: ver [`docs/entorno-local.md`](../../docs/entorno-local.md). Las builds Release usan producción.

Contra producción, la primera consulta puede tardar hasta ~1 minuto: la API gratuita de Render "duerme" tras un rato sin uso. La app espera hasta 90 s y ofrece un botón "Reintentar".

## Ejecutar en un iPhone físico

1. Conecta el iPhone por cable y desbloquéalo; acepta "Confiar en este ordenador".
2. En el iPhone activa el modo desarrollador: Ajustes > Privacidad y seguridad > Modo de desarrollador (pide reiniciar).
3. En Xcode, selecciona tu iPhone como destino. La firma es automática con el equipo `SUX4J95Z5F` (ya configurado en `project.yml`); inicia sesión con tu Apple ID en Xcode > Settings > Accounts si hace falta.
4. Cmd+R. La primera vez iOS bloqueará la app: en el iPhone ve a Ajustes > General > VPN y gestión de dispositivos, elige tu perfil de desarrollador y pulsa "Confiar".

## Cliente de la API generado

El cliente se genera desde `apps/api/openapi.json` con [swift-openapi-generator](https://github.com/apple/swift-openapi-generator) de Apple y **se commitea** en `Mirach/Core/API/Generated/` (no usamos el plugin de build: así el diff de un cambio de contrato se ve en el PR y la compilación no depende de correr un plugin).

```bash
cd apps/ios
./scripts/generate-api.sh
```

- **Cuándo regenerar:** cada vez que cambie `apps/api/openapi.json` (el CI falla si el cliente commiteado quedó desactualizado).
- **Determinismo:** la versión del generador está fijada en `scripts/openapi-generator/Package.swift` (1.13.1) y la configuración en `scripts/openapi-generator-config.yaml` (tipos y cliente, acceso `internal`). La primera ejecución compila el generador (unos minutos); las siguientes son rápidas. El runtime (`swift-openapi-runtime` 1.12.2) y el transporte (`swift-openapi-urlsession` 1.3.2) se fijan en `project.yml`.
- **Versiones de paquetes:** `project.yml` fija los paquetes directos y `Package.resolved` (commiteado) fija todos, incluidas las dependencias transitivas del SDK de Google. `generate.sh` lo copia dentro del `.xcodeproj` generado, y el CI compila con `-onlyUsePackageVersionsFromResolvedFile`, así que falla si el archivo no coincide con `project.yml`. Al agregar o cambiar un paquete: edita `project.yml`, corre `./scripts/generate.sh`, resuelve (`xcodebuild -resolvePackageDependencies -project Mirach.xcodeproj -scheme Mirach`) y copia `Mirach.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved` a `apps/ios/Package.resolved`.
- **Las pantallas no usan los tipos generados:** dependen del protocolo `MirachAPI` (`Mirach/Core/API/MirachAPI.swift`), cuya implementación `OpenAPIMirachAPI` envuelve el cliente generado, traduce sus errores y expone solo lo que las pantallas necesitan. Para sumar un endpoint: agrega el método al protocolo y a la implementación, con su prueba.
- **Forma de OpenAPI que necesita el generador:** `apps/api/openapi.json` se emite como OpenAPI **3.0.3**, no 3.1. El generador (1.13.1) no soporta las propiedades anulables escritas en 3.1 como `anyOf: [T, {type: "null"}]`: avisa `Schema "null" is not supported` y las omite del tipo generado (27 propiedades, p. ej. `estadoGlobal`, `estadoSemaforo`, `porcentajeBp`). En 3.0 zod-openapi las escribe como `nullable: true`, que sí soporta. Además exige `required: true` en los cuerpos `multipart/form-data` (`/api/ingestas*`); el contrato ya lo declara. Si la API vuelve a 3.1, `GeneratedNullableFieldsTests` falla al compilar o decodificar. Un aviso nuevo del generador (`warning:` en la salida de `generate-api.sh`) significa que se está omitiendo algo del contrato: no lo ignores.

## Tokens de diseño

Colores, textos de bloque y de estado, familia tipográfica, radio y espaciado salen de `design/tokens.json`, que a su vez copia las variables de Figma (ver `design/README.md`). El script `scripts/generate-ios-tokens.mjs` (Node, sin dependencias) los convierte, de forma determinista, en dos cosas que **se commitean**:

- `Mirach/Resources/Tokens.xcassets`: un color set por token, en una carpeta por grupo (`Base`, `Bucket`, `Estado`, `Feedback`, `Ingreso`) con espacio de nombres (`Bucket/gustos`). El valor claro es la apariencia "Any" y el oscuro la apariencia `luminosity: dark`, en sRGB.
- `Mirach/Core/Design/GeneratedTokens.swift`: accesores tipados. `Color.Mirach.<Grupo>.<token>` (por ejemplo `Color.Mirach.Bucket.gustos`), `MirachCopy.Bucket.gustos` (textos), `MirachFont` (familia), `MirachRadius` (radio), `MirachSpacing` (espaciado) y el modificador `.mirachFigures()` (cifras con dígitos tabulares).
- **Tipografía:** Inter 4.1 vive en `Mirach/Resources/Fonts` (con su licencia OFL) y se registra con `UIAppFonts` en `project.yml`. Las vistas usan `.font(.mirach(.footnote))` en lugar de `.font(.footnote)`: misma medida del estilo del sistema y Dynamic Type, con Inter. `MirachTypography.applyToSystemBars()` pone Inter en las barras de navegación y pestañas; las alertas del sistema siguen en San Francisco.

```bash
cd apps/ios
./scripts/generate-tokens.sh
```

- **Cuándo regenerar:** cada vez que cambie `design/tokens.json`. El CI falla si lo commiteado quedó desactualizado. Nunca edites los archivos generados a mano.
- **Claro y oscuro:** los colores se adaptan solos a la apariencia del sistema; ninguna vista decide un color según el tema.
- **Reglas que los tokens no expresan:** el color nunca va solo (siempre con etiqueta o glifo) y los rellenos de bloque no se usan como color de texto.
- **Gustos y `Deseos`:** el bloque del 30% se muestra siempre como «Gustos» (`MirachCopy.Bucket.gustos`). `Deseos` es el valor del API: solo se usa al hablar con el API y en los identificadores de accesibilidad (`resumen.bucket.Deseos`), que se arman con `apiName` para no depender del texto visible.

```swift
Text(MirachCopy.Bucket.deseos)
    .foregroundStyle(Color.Mirach.Base.foreground)
Text(total).mirachFigures()
```

## Clave de la API y sesión

Toda llamada a `/api` necesita el header `x-api-key` (clave pública del cliente, ADR-047) y, después de iniciar sesión, `Authorization: Bearer <sesión>`. Lo agrega `APIAuthMiddleware` (`Mirach/Core/API/`), que **nunca** toca rutas fuera de `/api` (como `/version`) y no envía un header vacío. Además, **toda** petición (también `/version`) lleva `X-App-Platform: ios` y `X-App-Version` (el `CFBundleShortVersionString`), que el API registra en los logs y usa en `GET /api/config` para pedir que se actualice una versión vieja (ADR-005 §4).

La clave **no está en el repo**. Para configurarla:

```bash
cd apps/ios
cp Config/Secrets.example.xcconfig Config/Secrets.xcconfig   # está en .gitignore
# edita Config/Secrets.xcconfig y pon el valor real en MIRACH_API_KEY
./scripts/generate.sh
```

`Config/Base.xcconfig` define `MIRACH_API_KEY` vacía e incluye `Secrets.xcconfig` si existe; `project.yml` la publica en `Info.plist` y `AppConfiguration.apiKey` la lee. Sin el archivo la app compila igual (la clave queda vacía), pero **no arranca normal**: al iniciar, `ConfigurationCheck` detecta la clave vacía y

- en Debug registra el error y lanza `assertionFailure` (la app se detiene en el simulador para que no pase inadvertido; las pruebas unitarias lo omiten);
- en Release muestra la pantalla «La app no está configurada correctamente» en lugar de un bucle de inicio de sesión.

Si el servidor rechaza la clave (401 `API_KEY_INVALIDA`) se muestra la misma pantalla y la sesión guardada se conserva.

## Inicio de sesión y sesión

- **Qué espera el servidor** (`POST /api/auth/apple/token`): `identityToken` (el JWT de Apple, con audiencia `app.mirachbudget.ios`), `nonce` y, solo la primera vez que ese Apple ID autoriza la app, `nombre`. El `nonce` es obligatorio: la app genera un valor aleatorio crudo por intento, le da a Apple su SHA-256 en hexadecimal (`request.nonce`) y envía al API el valor crudo; el servidor lo vuelve a hashear y lo compara con el claim del token (`AppleNonce`, `SignInViewModel`).
- **Código de autorización:** la app lee `ASAuthorizationAppleIDCredential.authorizationCode` (Data a UTF-8; si falta o no decodifica se omite) y lo envía como `authorizationCode` junto al token y el nonce. Es de un solo uso y vale 5 minutos: el servidor lo canjea por un refresh token (guardado cifrado) para revocarlo al eliminar la cuenta; el inicio de sesión funciona igual sin él. Nunca se registra en logs. Esta rama debe mergearse DESPUÉS del PR del API `feat/api-apple-revocation`, cuyo `openapi.json` trae el campo (el chequeo de CI regenera el cliente desde ahí).
- **Acceso con correo (solo para la revisión de la App Store, ADR-051):** la pantalla pide `GET /api/auth/capabilities` y solo cuando `passwordLoginEnabled` es `true` muestra, bajo el botón de Apple, «Acceso con correo». Al abrirlo aparecen correo y contraseña (`PasswordSignInForm`) y «Ingresar», que llama a `POST /api/auth/login` (`signInWithPassword`) y guarda la sesión por el mismo camino que Apple (Keychain vía `SessionController`). El servidor solo acepta el correo de la lista permitida (`REVIEW_LOGIN_EMAIL`); sin esa variable el flag es `false` y la app no muestra nada. Si Apple está apagado pero el flag está encendido, la pantalla ofrece igualmente el formulario. Errores: 401 `CREDENCIALES_INVALIDAS` → «Correo o contraseña incorrectos» (los campos se conservan), 429 → «Demasiados intentos, intenta más tarde», red → el mensaje de conexión. La contraseña no se registra ni se guarda; el botón se deshabilita mientras se envía.
- **Sesión:** la respuesta (`token`, `userId`, `expiresAt`) se guarda en el Keychain (`KeychainSessionStore`: servicio `app.mirachbudget.ios.session`, accesible tras el primer desbloqueo y solo en este dispositivo) detrás del protocolo `SessionStore`; las pruebas usan `InMemorySessionStore`. `SessionController` (`@Observable`) guarda la fase (`validating`, `signedOut`, `signedIn`, `connectionFailed`, `misconfigured`) y `RootView` solo dibuja esa fase.
- **Cuenta anónima (ADR-013, guía 5.1.1(v) de la App Store):** la pantalla de inicio de sesión no obliga a registrarse. Su primera acción, «Continuar sin cuenta» (con el aviso «Tus datos quedan solo en este dispositivo. Si borras la app o cambias de teléfono sin vincular una cuenta, los pierdes.»), llama a `POST /api/auth/anonimo` (`signInAnonymously`) con las mismas versiones de términos y privacidad que el inicio con Apple o Google, y guarda la sesión marcada como anónima. La marca es el campo `Session.isAnonymous`, que se guarda con la sesión en el Keychain y sobrevive al reinicio; una sesión guardada por una versión anterior no trae el campo y se lee como no anónima. No depende de ningún proveedor: funciona también si el servidor los tiene todos apagados. Una sesión anónima se renueva sola mientras se usa la app (la lógica es del servidor, ADR-013) y un 401 `SESION_INVALIDA` la cierra como a cualquier otra.
- **Vincular la cuenta (Perfil, solo con sesión anónima):** la sección «Respalda tus datos» ofrece «Vincular con Apple» y «Vincular con Google», solo los proveedores que `GET /api/auth/capabilities` deja encendidos (y Google solo si la compilación tiene cliente). Reutiliza el código nativo del inicio de sesión (`AppleCredential`, `AppleNonce`, `GoogleSignInLauncher`); no hay un segundo flujo de autorización. Llama a `POST /api/cuenta/vincular/apple` o `/google`; con 200 la sesión guardada se reemplaza por la que devuelve el servidor (ya no anónima, mismo `userId`) y Perfil muestra «Cuenta vinculada». Sin respuesta: «Problema de conexión. Revisa tu conexión e inténtalo de nuevo.»; cualquier otro fallo: «No pudimos vincular la cuenta. Inténtalo de nuevo.».
- **La cuenta ya existe (409 `CUENTA_YA_EXISTE`):** `APIError.accountAlreadyExists` (y `.accountNotAnonymous` para `CUENTA_NO_ANONIMA`, que se muestra como fallo genérico). Perfil pregunta «Esa cuenta ya existe» con el texto «Si entras a ella, uniremos los datos de este dispositivo con los de esa cuenta.» y los botones «Entrar y unir datos» y «Cancelar» (cancelar no envía nada). «Entrar y unir datos» primero guarda la sesión anónima en un segundo ítem del Keychain (`KeychainSessionStore`, cuenta `anonymous-backup`, que ni «Cerrar sesión» ni el 401 borran), después entra con la misma credencial por la ruta ordinaria (`/api/auth/apple/token` o `/api/auth/google/token`) y por último llama a la fusión; si la copia no se puede guardar no se inicia sesión, y si entrar falla la sesión anónima sigue vigente y no se fusiona nada. Al cambiar de cuenta `RootView` reconstruye las pestañas (`.id(userId)`) y se descarta la cartola en preparación.
- **Movimientos:** la pestaña `Features/Movimientos` muestra el mes en tres paneles (Necesidades, Gustos, Ahorro) que funcionan como acordeón: los tres encabezados quedan siempre en pantalla y solo un panel está abierto (Necesidades al entrar), ocupa el alto restante y tiene su propio scroll; tocar otro encabezado lo abre y cierra el anterior (`MovimientosViewModel.openBucket`, que se conserva al cambiar de mes y al mover). Cada encabezado lleva `{total} · {porcentaje}` tal como los manda el API (la app no calcula nada; «—» sin porcentaje). `MovimientosViewModel` resuelve el mes una sola vez (`periodos()`, el más reciente con datos; sin meses, el mes actual) y pide los tres buckets en paralelo; si uno falla, muestra el error con «Reintentar». Cada panel es un `DetalleBucketViewModel`, así que «Mover» abre la misma hoja del detalle de bucket (`ReclasificarSheet`, con su confirmación «Cambiar de grupo» comparada contra el bucket del propio movimiento) y no hay otra copia de ese flujo; el detalle avisa cada movimiento hecho con `onMoved`. Tras mover, los tres paneles se recargan, el Resumen también y el aviso «Movido a {Bucket} · {Categoría}» ofrece «Deshacer» (la misma llamada de reclasificación a la categoría anterior), salvo si el movimiento venía de «Sin categoría» o se guardó con «Aplicar a parecidos». Con tamaños de texto de accesibilidad la pantalla es una sola lista con scroll: los tres encabezados y las filas del panel abierto. Identificadores: `movimientos.pane.{Bucket}`, `movimientos.header.{Bucket}` (el botón que abre el panel; su valor es «Abierto» o «Cerrado»), `movimientos.row.{id}`, `movimientos.move.{id}`, `movimientos.notice`, `movimientos.undo`.
- **Unir los datos (ADR-014):** `MirachAPI.mergeAnonymousAccount(originToken:)` llama a `POST /api/cuenta/fusionar` con el token de la sesión anónima guardada; el token solo viaja a esa ruta y nunca se registra. `APIError.mergeOriginInvalid` es el 409 `ORIGEN_INVALIDO` (y `.mergeDestinationAnonymous` el `DESTINO_ANONIMO`); un 401 `SESION_INVALIDA` sigue pasando por el único lugar que cierra la sesión. `SessionController` es dueño del proceso: `hasParkedAnonymousSession` (estado observable, para que Perfil se redibuje cuando el ítem se borra), `mergeState` y `mergeRevision`, que sube con cada fusión exitosa y hace que `SignedInView` recargue Resumen, categorías y la cartola en preparación. El estado vive en el controlador y no en la pantalla porque el cambio de cuenta reconstruye las pestañas mientras la fusión sigue en curso. Con éxito se borra el ítem guardado y Perfil muestra «Datos de este dispositivo unidos a tu cuenta». Con cualquier otro fallo (salvo `ORIGEN_INVALIDO`) la persona sigue en la cuenta, el ítem se conserva y Perfil muestra «No pudimos unir los datos de este dispositivo. Puedes intentarlo de nuevo desde Perfil.». Con `ORIGEN_INVALIDO` el ítem se borra y Perfil muestra «Esos datos ya no están disponibles.».
- **Datos de este dispositivo (Perfil, sesión ordinaria con una sesión anónima guardada):** la sección «Datos de este dispositivo» dice «Tienes datos guardados de cuando usaste la app sin cuenta.» y ofrece «Unir a mi cuenta», con los mismos mensajes de éxito y fallo; desaparece cuando ya no hay ítem guardado, y un segundo toque con la petición en curso no hace nada. La app nunca fusiona sin una de las dos acciones explícitas («Entrar y unir datos» o «Unir a mi cuenta»). Identificadores de accesibilidad: `perfil.merge`, `perfil.merge.text`, `perfil.merge.action`, `perfil.merge.progress`, `perfil.merge.result` y `perfil.merge.error`. Los contenedores de sección (`perfil.link`, `perfil.consent`, `perfil.merge`) usan `accessibilityElement(children: .contain)` para que sus hijos conserven su propio identificador (`perfil.link.apple`, `perfil.link.google`, …).
- **Perfil anónimo:** no ofrece «Cerrar sesión» (cerrarla perdería los datos, porque el token es la única llave); «Eliminar cuenta» sigue. `GET /api/auth/me` responde `email: ""` para una cuenta anónima y Perfil no muestra la fila de correo.
- **Arranque:** sin token va al inicio de sesión; con token valida con `GET /api/auth/me`: 200 entra, 401 descarta la sesión y va al inicio de sesión, y un fallo de red muestra «Reintentar» **sin borrar la sesión**.
- **401 en cualquier llamada autenticada:** `OpenAPIMirachAPI` lo detecta en un solo lugar; si el código es `SESION_INVALIDA` avisa al `SessionController` (por `SessionExpiryRelay`), que borra la sesión y vuelve al inicio de sesión, sin reintento. Un `API_KEY_INVALIDA` no cuenta como sesión vencida.
- **Cerrar sesión** (pestaña Perfil, solo cuentas no anónimas, `SessionController.signOutRemotely`): primero llama a `POST /api/auth/logout` (el token todavía viaja en esa petición) y después borra el token local. La llamada es de mejor esfuerzo: si falla (sin red, 5xx) o no responde en 5 s (el servidor gratuito tarda hasta ~50 s en despertar), la persona queda igualmente sin sesión y no ve ningún error; el token podría seguir vigente en el servidor hasta que venza.
- **Eliminar cuenta** (Perfil, pantalla propia con campo de texto): el botón «Eliminar definitivamente» solo se habilita con el texto exacto `ELIMINAR` y esa misma cadena viaja en `DELETE /api/cuenta` (`{"confirmacion":"ELIMINAR"}`). En 204 se borra la sesión del Keychain y, por el gancho `SessionController.onSessionEnded`, la copia de la cartola en preparación y su contraseña; se vuelve al inicio de sesión con el aviso «Tu cuenta y tus datos se eliminaron». Un 400 `CONFIRMACION_INVALIDA` o un fallo de red/5xx dejan la cuenta y la sesión intactas y ofrecen reintentar; un 401 pasa por el relé único y no afirma que se borrara nada, salvo en el reintento de un intento que terminó sin respuesta (timeout o 5xx): ahí el 401 prueba que el servidor sí borró (la sesión ya no existe) y se muestra el aviso de cuenta eliminada.
- **Revocación en Apple (resuelta):** al eliminar la cuenta, el servidor revoca el refresh token de Sign in with Apple antes de borrar (`AppleRevocadorIdentidadExterna`, ADR-049; API #64, iOS #65). La app envía el `authorizationCode` en el inicio de sesión para que el servidor pueda canjearlo. Sin las variables `APPLE_*` en el servidor la revocación queda apagada y el borrado sigue funcionando, así que conviene confirmar que producción las tiene (`docs/catalogo/README.md`, brecha 6). Apple la exige junto con la eliminación en la app (guía 5.1.1(v)).
- La app es solo en español (`CFBundleLocalizations: es`), así el botón de Apple dice «Continuar con Apple». El botón del sistema cambia de estilo (negro/blanco) al lanzar la app, no en vivo si cambias la apariencia con la app abierta.

### Probar el inicio de sesión

- **Simulador:** Sign in with Apple necesita un Apple ID con sesión iniciada en el simulador (Ajustes > Iniciar sesión en el iPhone). Hace falta además `Secrets.xcconfig` con la clave real. Cancelar la hoja no muestra error.
- **iPhone físico:** firma automática con el equipo `SUX4J95Z5F`; funciona con tu Apple ID del dispositivo. Para repetir la primera autorización (con nombre) revoca la app en Ajustes > tu nombre > Contraseña y seguridad > Inicia sesión con Apple.
- **Sin red ni Apple ID:** las pruebas de interfaz usan los argumentos `-uiTestStubbedClient`, `-uiTestSavedSession` (arranca con sesión guardada) y `-uiTestMissingAPIKey` (simula la clave vacía) y `-uiTestPasswordLogin` (enciende el formulario de correo; el stub acepta `revisor@example.com` / `correcta`).

### Onboarding de primer uso (PER-01, #133)

- **Qué es:** tres pasos antes de las pestañas: ingreso mensual («Prefiero que lo calcule la app» lo salta), perfil de porcentajes (las mismas tarjetas de Perfil, con el perfil de la cuenta seleccionado) y la invitación a subir la primera cartola («Subir cartola» abre la pestaña Agregar directo en el flujo de subida; «Ahora no» deja en el Resumen). Código en `Mirach/Features/Onboarding/`.
- **Cuándo aparece:** lo decide `OnboardingGate`. Una cuenta creada con «Continuar sin cuenta» siempre (`SignInViewModel` avisa con `onAccountCreated`). Cualquier otra, si está vacía (`ingresoDeclarado()` es `nil` y `periodos()` está vacío) y no se vio en este teléfono. Mientras lee, `SignedInView` muestra un progreso. Una cuenta con datos se marca como vista; una lectura fallida muestra la app y no marca nada.
- **Un solo `PUT`:** el contrato exige `perfil` en `PUT /api/perfil/presupuesto`, así que el ingreso se envía junto con el perfil al continuar desde el paso 2 (`guardarPerfilPresupuesto(_:ingresoDeclarado:)`). Si se saltó el ingreso y el perfil no cambió, no se envía nada.
- **«Visto»:** `FileOnboardingSeenStore` guarda los ids de usuario en `Application Support/onboarding-seen.json`. No usa `UserDefaults` porque es una API con motivo requerido y `PrivacyInfo.xcprivacy` no declara ninguna (`PrivacyManifestTests`).
- **Campo de monto:** el `TextField` es invisible y un `Text` encima muestra el monto con puntos de miles. Reescribir el texto de un `TextField` mientras se escribe pierde el cursor y dígitos.
- **Cliente de prueba:** con `-uiTestStubbedClient`, «Continuar sin cuenta» crea la cuenta `stub-anon` y muestra el onboarding; la cuenta de `-uiTestSavedSession` tiene ingreso y movimientos, así que no lo muestra.

### Ingreso mensual (pantalla 48, PER-02) e Inicio del mes (pantalla 51, PER-08)

- **Dónde:** las dos se abren desde filas de la pestaña Perfil, junto a «Perfil de porcentajes» (la app todavía no tiene pestaña Ajustes). Código en `Mirach/Features/AjustePresupuesto/`: un solo `AjustePresupuestoViewModel` (`Ajuste.ingreso` o `.diaCorte`) y una sola vista, porque cargan y guardan igual. Identificadores: `perfil.ingreso`, `perfil.inicioMes`; en pantalla `ingresoMensual.*` e `inicioMes.*` (`note`, `field`, `picker`, `save`, `saveError`, `retry`).
- **Contrato:** leen `GET /api/perfil/presupuesto` (`presupuestoActual()`: perfil, metas, día e ingreso) y guardan con `PUT /api/perfil/presupuesto`. Como `perfil` es obligatorio, `guardarIngresoDeclarado(_:sobre:)` y `guardarDiaCorte(_:sobre:)` envían el perfil guardado (y sus metas si es `personalizado`) más solo el campo que cambia: el ingreso va como cadena decimal sin `diaCorte`, y el día va sin `ingresoDeclarado`, así el otro no cambia. Los modelos generados no se tocaron.
- **Comportamiento:** «Guardar» queda deshabilitado sin cambios (el ingreso además debe ser positivo) y muestra progreso («Guardando») mientras guarda. El aviso de recálculo es el texto fijo bajo el título, sin diálogo. Con éxito vuelve a Perfil y recarga el Resumen (el mismo `onBudgetProfileSaved` de la pantalla 49). Un 400 no es un error de la persona (la app arma el valor): muestra «No pudimos guardar. Inténtalo de nuevo.» y conserva lo escrito; sin conexión, el aviso de conexión; un 403 ofrece los planes; un 401 pasa por el relé único. El campo del ingreso es el mismo del onboarding (`PesoInput`).
- **Selector de día:** rueda de 1 a 28. No muestra las fechas de cada período («25 sep – 24 oct»): ningún endpoint que use la app entrega las fechas de un día de corte que todavía no se guardó (`fechaInicio`/`fechaFin` solo vienen del período ya pedido) y la app no las calcula. Queda pendiente un endpoint de vista previa en el API.

### Planes y compras (PLA-03, PLA-05, PLA-10)

- **Quién decide el plan:** el API. La app nunca lee el plan del SDK de la tienda: pregunta `GET /api/plan` y solo usa la tienda para vender y restaurar.
- **RevenueCat (ADR-012):** `Core/Compras/PlusPurchases.swift` es lo que la app necesita de la tienda y `RevenueCatPurchases` lo implementa. La clave pública del SDK (`appl_...`) está en `project.yml` como `REVENUECAT_API_KEY` y llega a `Info.plist`; no es un secreto. Sin esa clave la app no muestra ningún enlace a los planes.
- **Identidad:** el SDK se configura con el id interno de la cuenta de Mirach (`appUserID`), nunca de forma anónima, y cada compra o restauración lo vuelve a comprobar. El webhook del API busca la cuenta por ese id; una compra sin él quedaría sin dueño. Al terminar la sesión el SDK olvida la cuenta.
- **Pantalla «Planes»:** se abre desde «Ver planes» en Perfil y desde el aviso de fin de prueba del Resumen (PLA-09). Muestra el plan de la cuenta, lo que puede comprar y «Restaurar compras». Qué se ofrece: en el plan gratis y durante la prueba, anual, mensual y Fundador; durante el lanzamiento (Plus gratis para todos) solo Fundador; con una suscripción activa o Plus de por vida, nada. El Fundador deja de ofrecerse cuando el API informa cero cupos.
- **Después de comprar:** el API se entera por el webhook de RevenueCat, que llega unos segundos después. La app vuelve a leer el plan hasta 6 veces, cada 2 segundos; si todavía no cambió, avisa que Plus puede tardar unos minutos en activarse, sin tratarlo como error.
- **Productos:** `plus_mensual`, `plus_anual` y `plus_fundador`, los mismos ids de App Store Connect, dentro del offering marcado como actual en RevenueCat.
- **Privacidad (ADR-012):** RevenueCat recibe el historial de compras junto con el id interno de la cuenta. `PrivacyInfo.xcprivacy` lo declara como `PurchaseHistory`, ligado al usuario, sin rastreo, con los fines App Functionality y Analytics (los dos que la [documentación de RevenueCat](https://www.revenuecat.com/docs/platform-resources/apple-platform-resources/apple-app-privacy) pide a toda app que usa el SDK; el manifiesto del propio SDK lo declara sin ligar porque no sabe que la app lo identifica). La etiqueta de privacidad de App Store Connect no sale del manifiesto y se edita a mano: App Privacy > Edit > **Purchases > Purchase History**, fines **App Functionality** y **Analytics**, ligado a la identidad **Sí**, rastreo **No**; y en **Identifiers > User ID**, que ya está declarado, agregar el fin **Analytics**. Debe quedar publicada antes de enviar a revisión la versión que trae la pantalla «Planes». La política de `apps/landing/src/pages/privacidad.astro` nombra a RevenueCat; al cambiar su texto se sube `LegalDocuments.version`.
- **Función de Plus sin Plus (403 `PLAN_PLUS_REQUERIDO`, S9, S14, S15):** el adaptador convierte esa respuesta, y solo esa, en `APIError.plusRequired(message:)` en cada ruta que el contrato declara (resumen, detalle de bucket, parecidos, reclasificar con «aplicar a parecidos», ingresos del mes, preview y commit de cartola, crear categoría, editar y eliminar categoría, patrones y perfil de porcentajes). Un 403 de otro código conserva su significado (`CATEGORIA_INTERNA` sigue siendo categoría protegida o rechazo con el mensaje del servidor; el resto, `badStatus(403)`). Las pantallas muestran «Esta función es parte de Mirach Plus.» (`PlusRequired.message`) y, si el build puede vender, «Ver planes»: una pantalla que no pudo cargar un mes fuera de la ventana (Resumen, Ingresos, Detalle de bucket, Movimientos) muestra el aviso en lugar de «Reintentar»; los formularios y avisos en línea (crear categoría, editar o eliminar categoría y patrón, mover un movimiento, guardar un perfil) lo muestran en su mensaje de siempre con el botón debajo. «Ver planes» abre `PlanesView` en una hoja, con el `PlanesAccess` que `SignedInView` pone una sola vez en el entorno (`\.planesAccess`); sin él (build sin clave del SDK) solo se ve el mensaje.
- **Cartola sobre el límite de bancos (IMP-24, S15):** el 403 de preview o de commit significa que el banco queda fuera de los primeros bancos del plan gratis. La pantalla muestra el texto que manda el servidor (hoy es el mensaje genérico de Plus) y, si no trae texto, el genérico; la app no escribe el número de bancos. El archivo queda en su copia temporal: «Reintentar» lo lee otra vez (sirve cuando la cuenta ya tiene Plus), «Elegir otro archivo» o «Empezar de nuevo» lo descartan. La explicación del límite *antes* de pedir el archivo está en la pantalla de Subir (IMP-24, S16): ver el punto siguiente.
- **Explicación del límite de bancos antes del archivo (IMP-24, S16):** `GET /api/plan` responde `bancos` (`nil` con Plus; `{maximo, usados}` en el plan gratis, con los nombres de los bancos que cuentan). `PlanCuenta.bancos` lo guarda y `SubirCartolaViewModel.refreshPlan()` lo lee. Cuando `usados` llegó a `maximo`, el estado inicial de Subir muestra, sobre el botón «Elegir archivo», «En el plan gratis puedes importar desde {maximo} bancos. Ya usas {bancos}. Puedes seguir subiendo cartolas de esos bancos o pasar a Plus para usar los demás.» (el número y los nombres vienen del API; con un solo banco, «desde 1 banco» y «de ese banco»; los nombres van como lista en español: «A y B», «A, B y C»). Con un `PlanesAccess` en el entorno ofrece «Ver planes» (la misma hoja de siempre, `PlusRequiredNote`); sin él, solo el texto. Elegir archivo sigue posible: una cartola de uno de esos bancos se acepta. No se muestra si `bancos` es `nil`, si `usados` está bajo `maximo`, mientras el plan no se conoce ni si la lectura falla (un fallo conserva lo ya sabido y nunca muestra un error; el flujo no depende de esa lectura). El plan se lee al abrir la pantalla, al terminar una importación y cuando la pantalla de planes informa un cambio de plan. Los bancos pertenecen a la cuenta: `endSession()` los descarta. Con `-uiTestBankLimit` el cliente de prueba responde dos bancos usados.
- **Cliente de prueba:** con `-uiTestStubbedClient` la cuenta está en el plan gratis con cupos de Fundador y la tienda es `StubPlusPurchases` (precios fijos, restaurar no encuentra compras).

### Agregar y registrar a mano (MOV-02, MOV-09, MOV-10)

- **Pestaña «Agregar»:** reemplaza a «Subir». Su raíz (`AgregarView`, pantalla 06) tiene un `NavigationStack` propio con dos opciones: «Subir cartola» (`SubirCartolaView`, el flujo de siempre, que ya no lleva su propio `NavigationStack`) y «Registrar a mano». Los atajos que antes abrían la pestaña Subir (el botón del mes vacío, el aviso «cartola lista» y la invitación del onboarding) llevan directo al flujo de subida (`SignedInView.openUpload`). El aviso «cartola lista» se da por visto solo cuando la subida está en pantalla.
- **Formulario (`RegistroManualView`, pantallas 07, 41 y 42):** tipo Gasto o Ingreso, monto (teclado numérico, sin decimales; se muestra agrupado y viaja como entero en texto), fecha (`DatePicker` que no ofrece días futuros, hoy por defecto), descripción y, solo en un gasto, la categoría agrupada por bucket (`CategorySheet` sin «Crear categoría»; el `bucket` que viaja es el de la categoría, `Deseos` en el cable). Un ingreso no envía `bucket` ni `categoriaId`. «Continuar» marca lo que falta (monto, descripción, fecha futura, categoría) sin llamar al API; el servidor decide.
- **Resumen (pantalla 43):** siempre se muestra antes de llamar al API. «Guardar» envía `POST /api/movimientos` y queda deshabilitado mientras responde (no hay doble envío); «Editar» vuelve al formulario con lo escrito.
- **Errores:** un 400 conserva lo escrito, vuelve al formulario y marca el campo que nombra `code` (`FECHA_FUTURA`, `DESCRIPCION_VACIA`/`DESCRIPCION_LARGA`, `MONTO_*`/`SIN_MONTOS`, `CATEGORIA_FUERA_DE_CATALOGO`/`BUCKET_CATEGORIA_NO_CONCUERDA`; estos dos recargan el catálogo y sueltan la categoría que ya no existe); `BODY_INVALIDO` o un código desconocido muestran el mensaje genérico. Los textos son de la app, nunca el `message` del servidor. El 403 muestra el mensaje de Plus con «Ver planes»; sin conexión y otros fallos, los textos genéricos de guardar; una sesión vencida sigue el manejo de siempre (`onSessionExpired`).
- **Después de guardar (201):** vuelve a la pestaña Resumen, anuncia «Movimiento guardado» a VoiceOver y recarga el Resumen y Movimientos.
- **Borrar (MOV-09):** un movimiento con `origen` «Manual» ofrece «Eliminar movimiento» en la hoja de reclasificar (detalle de bucket y pestaña Movimientos, `DetalleBucketViewModel.askToDelete`) y en el diálogo de un ingreso manual (`IngresosViewModel.askToDelete`). Pide confirmación con una alerta que dice la consecuencia («Se quitará de tus movimientos y del cálculo del mes. No se puede deshacer.») y un botón destructivo «Eliminar». 204: se quita la fila, se avisa «Movimiento eliminado» (sin «Deshacer») y se recarga el Resumen; 404: la fila se quita igual con «Ese movimiento ya no existe.». Los movimientos de una cartola nunca lo ofrecen (se corrigen borrando la importación). No hay edición (MOV-10): corregir es borrar y registrar de nuevo.
- **API:** `MirachAPI.registrarMovimiento(_:)` (`POST /api/movimientos`, `MovimientoManualNuevo`; el 400 es `MovimientoManualError.rejected(code:message:)`, el 403 `APIError.plusRequired`) y `MirachAPI.eliminarMovimiento(id:)` (`DELETE /api/movimientos/{id}`; el 404 es `ReclasificarError.movementNotFound`). Las dos viven en `OpenAPIMirachAPI+Movimientos.swift`; el cliente de prueba de UI las responde sin red (el movimiento nuevo no aparece en sus listas, que son de septiembre de 2026).
- **Identificadores:** `agregar.subir`, `agregar.manual`, `manual.tipo.gasto|ingreso`, `manual.monto`, `manual.fecha`, `manual.descripcion`, `manual.categoria`, `manual.continuar`, `manual.error.{campo}`, `manual.resumen.*`, `manual.guardar`, `manual.editar`, `manual.notice`, `detalle.sheet.delete`, `ingresos.delete`.

### Subir cartola (T5a)

- **Archivo:** el selector del sistema (`.fileImporter`) limitado a `.xlsx` y `.pdf`. Antes de llamar al API se valida la extensión y los 10 MB; si pasa, se copia a una carpeta temporal propia (`tmp/cartolas/<uuid>/`) con acceso *security-scoped*, porque `commit` necesita el archivo otra vez. La copia se borra al terminar la importación, al descartar, al cambiar de archivo, al cerrar sesión y al arrancar la app (restos de una ejecución interrumpida).
- **Contraseña de PDF:** solo en memoria (propiedad privada del view model, fuera de `state`), nunca en disco ni en registros; se reenvía en la vista previa y en `commit` y se descarta al descartar, cambiar de archivo, terminar o cerrar sesión.
- **Errores:** el adaptador traduce los códigos del contrato (`PDF_PROTEGIDO`, `PDF_PASSWORD_INCORRECTA`, `SIN_MOVIMIENTOS`, 409 `CATALOGO_INCOMPLETO`, 503 `CATALOGO_NO_DISPONIBLE`, 500, 400 genérico con su `message`) a `IngestaError`. Un 400 cuyo cuerpo el cliente generado no puede decodificar (un `code` desconocido) conserva su `message`.
- **Pruebas de interfaz:** XCUITest no maneja el selector del sistema. Solo en Debug, `-uiTestFixturePath <archivo>` muestra un botón «Usar archivo de prueba» que elige ese archivo; los fixtures están en `MirachUITests/Fixtures/` (copias de `apps/api/test/fixtures/`). Con el cliente de prueba, un archivo cuyo nombre contiene «protegida» pide la contraseña `correcta`.

### Revisar y editar (T5b)

- **Catálogo:** `GET /api/categorias` se carga al llegar a la decisión. Si falla, «Subir tal cual» sigue disponible y «Revisar y editar» queda deshabilitada con «Reintentar».
- **Lista:** todas las filas, agrupadas por bucket y categoría (Necesidades, Gustos, Ahorro), con las ya cargadas aparte al final («Ya cargados», no editables). Cada fila muestra su clasificación «Bucket · Categoría» (la sugerida; sin sugerencia, «Deseos · Desconocido»). La lista es perezosa (`LazyVStack` con cabeceras fijas), pensada para cientos de filas.
- **Edición:** tocar una fila abre una hoja modal con las categorías agrupadas por bucket. La elección se guarda en memoria como `{rowIndex, categoriaId}`; solo viajan las filas tocadas y nunca un `categoriaId` nulo. Elegir de nuevo la categoría que el servidor ya sugería deshace la edición (la fila vuelve a clasificarla el servidor). El texto de `edits` se limita a 256 KB: una edición que lo superaría se rechaza con un aviso.
- **Errores:** un 400 en un `commit` con ediciones vuelve a la revisión con un mensaje genérico, recarga el catálogo y descarta las ediciones cuyas categorías ya no existen (el contrato no distingue un 400 por `edits` de uno por archivo; el archivo ya había pasado la vista previa). Otros errores conservan las ediciones y «Reintentar» las reenvía; «Volver a revisar» regresa a la lista.
- **Salir de la pantalla:** cambiar de pestaña conserva la revisión en memoria (el view model vive en `AppEnvironment`), así que no se pierde nada y no se pide confirmación; solo «Descartar» (con confirmación) y cerrar sesión la borran.
- **Cliente de prueba:** con `-uiTestStubbedClient`, el commit con ediciones responde `totalTransacciones` = número de ediciones recibidas y rechaza (400) una fila duplicada o una categoría fuera del catálogo, para que XCUITest verifique lo que llegó.

### Crear categoría desde una fila (T5c)

- **Entrada:** la hoja de categorías de una fila editable tiene «Crear categoría», que abre el formulario dentro de la misma hoja: nombre, grupo (Necesidades, Deseos o Ahorro, una fila rotulada cada uno con marca de selección, no solo color) y un patrón opcional que viene con la descripción de la fila (hasta 200 caracteres) y se puede editar o vaciar.
- **Petición:** `POST /api/categorias` con `{nombre, bucket, patrones: [{patron, matchType: "CONTAINS"}]}`; sin patrón, sin `patrones`. Nunca se envía `icono`.
- **Al crear:** la fila queda con la categoría nueva (una edición más), se refresca el catálogo y se repite la vista previa con el mismo archivo y contraseña («Actualizando la vista previa con la nueva categoría…»). Las ediciones manuales se conservan. El aviso es ««X» se aplicó a N filas más»; N cuenta las filas cuya sugerencia ahora es la categoría nueva, **sin** la fila de origen, las filas con edición manual ni los duplicados (sin cambios: «Categoría «X» creada.»). Si la vista previa repetida falla, la revisión sigue con las filas anteriores, la categoría nueva y las ediciones, con un aviso y «Reintentar».
- **Errores:** cada `code` (`NOMBRE_INVALIDO`, `BUCKET_NO_ASIGNABLE`, `ICONO_INVALIDO`, `PATRON_INVALIDO`, `MATCH_TYPE_INVALIDO`, `REGEX_INVALIDA`, `NOMBRE_DUPLICADO`, `PATRON_DUPLICADO`; `indice` en los anidados) aparece junto a su campo; un código desconocido muestra el `message` del servidor; 401 va por el relé único.
- **Aplazado:** selector de ícono (la lista de 25 valores no está en el contrato y habría que asociar cada uno a un símbolo). Los tipos de coincidencia distintos de «contiene» (empieza con, expresión regular) no están aplazados: la app no los ofrece (CLA-14).

### Detalle de bucket (T7)

- **Entrada:** cada fila de bucket del Resumen es un `NavigationLink` (`BucketRoute`: bucket y mes que se ven). Volver conserva el mes del Resumen; la tarea de carga del Resumen ya no se repite al volver (solo con un token nuevo, p. ej. tras importar).
- **Datos:** `GET /api/buckets/{bucket}/detalle?periodo=AAAA-MM` (`BucketDetalleMapper`; dinero por `Money.pesos`, nunca `Double`; una fila mal formada falla en vez de mostrar una cifra). Cabecera (total, % del ingreso o «—», «Meta: N%» solo si existe, cantidades), un grupo por categoría con ícono, subtotal y conteo, y sus movimientos (descripción, fecha corta en UTC, banco o «Manual», monto). El orden es el que manda el API: subtotal descendente, empates por nombre y «Sin categoría» al final.
- **Íconos:** `CategoryIcon` asocia los 25 valores de la lista permitida (ADR-045) a SF Symbols; `null` o un valor desconocido usa la etiqueta genérica, sin error. Una prueba verifica que cada símbolo existe en el sistema.
- **Reclasificar:** tocar un movimiento abre la hoja de categorías (`CategorySheet`, la misma de «Revisar y editar») con el catálogo de `GET /api/categorias` (se carga la primera vez; con «Reintentar» si falla). Elegir una categoría envía `PATCH /api/transacciones/{id}/categoria` con `{"categoriaId": ...}`, siempre el id y nunca el nombre (ADR-042). Si la categoría es de otro bucket, antes se pide confirmación («Este movimiento pasará de Deseos a Necesidades y cambiará el cálculo del mes.»; Cancelar revierte la elección). Elegir la categoría que ya tiene solo cierra la hoja.
- **Después:** se cierra la hoja, se muestra y se anuncia a VoiceOver «Movida a {bucket} · {categoría}» con lo que respondió el servidor, se repite el detalle y el Resumen repite su consulta para el mes que muestra. Errores: 400 deja el movimiento, avisa en la hoja y recarga el catálogo; 404 cierra la hoja, avisa y recarga el detalle; sin red avisa en la hoja; 401 va por el relé único sin mensaje.
- **Crear categoría:** «Crear categoría» en la hoja abre el mismo formulario de T5c sin el campo de patrón (los patrones se agregan después desde la categoría); la categoría creada queda elegida y sigue el camino normal (con confirmación si es de otro bucket).
- **Ignorar (MOV-04):** la misma hoja ofrece «Ignorar movimiento» (o «Volver a contarlo») aparte de las categorías; envía `PATCH /api/transacciones/{id}/ignorado`, cierra la hoja, avisa con «Deshacer» y recarga como al mover. Un movimiento ignorado sigue en la lista con el texto «Ignorado» y el monto atenuado, también en el detalle de ingresos; los totales vienen del API.
- **Ingresos del mes:** tocar un ingreso abre un diálogo con «Ignorar movimiento» (o «Volver a contarlo»); el aviso con «Deshacer» queda abajo y, tras el cambio, se recargan la lista y el Resumen. Un sobregiro (regla 15, `sobregiro: true`) lleva el texto «Sobregiro» y el monto atenuado.
- **Aplazado:** tocar la porción del gráfico del Resumen y el atajo de deslizar sobre una fila (la acción existe como botón accesible). El encabezado de grupo ya abre «Detalle de categoría» (T10). El semáforo no se muestra (decisión de producto, 2026-10-05).

### Categorías y Detalle de categoría (T10)

- **Pestaña Categorías:** `GET /api/categorias` agrupado en los tres buckets (siempre los tres; «Sin categorías» si uno está vacío), con ícono (SF Symbol o la etiqueta genérica), nombre, «N movimientos · N patrones» y, si el API la marca `esInterna`, «Categoría del sistema» para VoiceOver. El orden es el del API (por nombre); una categoría creada se coloca con la misma regla. Tirar para refrescar; si falla, la lista se queda y avisa.
- **Crear:** «Nueva categoría» abre el formulario de T5c (nombre, grupo, ícono opcional) sin patrón. `POST /api/categorias` con `icono` solo si se eligió. Cada `code` (`NOMBRE_INVALIDO`, `NOMBRE_DUPLICADO`, `BUCKET_NO_ASIGNABLE`, `ICONO_INVALIDO`) cae en su campo y el formulario no se cierra. Las categorías son únicas por `(usuario, bucket, nombre)` (ADR-042): el mismo nombre en otro bucket es válido.
- **Selector de ícono:** `CategoryIcon.options` guarda los 25 valores en el orden del catálogo, con su símbolo y su nombre hablado. La lista permitida **no está en `openapi.json`** (el catálogo la copia de `icono-categoria.ts`); si el API la cambia, hay que actualizar esa tabla. Un ícono ya puesto se puede reemplazar pero **no quitar**: el cliente generado no puede enviar `"icono": null` en el `PATCH` (la propiedad nullable opcional se omite al codificar).
- **Detalle de categoría** (desde la lista y desde el encabezado de grupo del detalle de bucket; la ruta lleva el `id`, nunca el nombre): el API no tiene un `GET` por categoría, así que lee el catálogo y toma la entrada por `id` («Esa categoría ya no existe» si falta). Edición en la misma pantalla con «Guardar» en la barra: el `PATCH` lleva solo los campos que cambiaron y no se envía un cuerpo vacío. Cambiar de bucket pide confirmación con los movimientos afectados, **también con cero** (ADR-038: el caso cero suaviza la frase, no salta la confirmación; el catálogo dice que con cero no se pide). Eliminar pide confirmación que nombra la consecuencia («Sus N movimientos pasarán a «Desconocido» de {bucket}. También se eliminarán sus M patrones.»). Salir con cambios sin guardar pregunta (el botón de retroceso del sistema se reemplaza mientras hay cambios). Una categoría `esInterna`, o una que responde 403 `CATEGORIA_INTERNA`, muestra el aviso y deshabilita edición y eliminación.
- **Patrones:** lista con el tipo rotulado. Los patrones nuevos son siempre «Contiene» y no hay selector de tipo (CLA-14); los de otro tipo que vienen del catálogo heredado se muestran con su rótulo (Empieza con, Expresión regular). «Agregar patrón» y editar en una hoja (sin autocorrección ni mayúscula automática), con la vista previa de los movimientos del mes que coinciden y la casilla «Mover también estos N movimientos». La coincidencia no distingue tildes ni mayúsculas (CLA-14). `POST /api/patrones` lleva `categoriaId`, el texto y `matchType: "CONTAINS"`, nunca `prioridad` (CLA-12); el `PATCH`, solo el texto. `PATRON_INVALIDO`, `REGEX_INVALIDA`, `PATRON_DUPLICADO` y `MATCH_TYPE_INVALIDO` salen bajo el campo y la hoja no se cierra. Eliminar un patrón pide confirmación (el catálogo dice «inmediato» en la pantalla y «confirmación explícita» en las reglas globales; se aplicó la segunda). Un botón visible en cada fila, además de la acción para VoiceOver.
- **Después de una escritura:** el cambio sube a `SignedInView`, que sube un contador (`catalogRevision`): la lista de Categorías se vuelve a leer (con aviso «El cambio se aplicó, pero…» si falla), el Resumen repite su consulta sin cambiar de mes, el detalle de bucket abierto relee sus grupos y su catálogo de la hoja, y la revisión de una cartola en curso relee el catálogo y descarta las ediciones cuya categoría ya no existe.
- **Aplazado:** quitar un ícono (límite del cliente generado, arriba). La prioridad de los patrones no está aplazada: no se envía ni se muestra, porque el desempate es por largo del patrón (CLA-12).

## Pruebas

Desde Xcode: Cmd+U (corre unitarias y de interfaz).

Desde la terminal:

```bash
xcodebuild -project Mirach.xcodeproj -scheme Mirach \
  -destination 'platform=iOS Simulator,name=iPhone 18 Pro' test
```

- `MirachTests`: pruebas unitarias con Swift Testing (`@Test`, `#expect`) de los view models y del `SessionController` (con un `MirachAPI` y un `SessionStore` falsos), del adaptador (con un transporte falso que alimenta el cliente generado real) y de una ida y vuelta real contra el Keychain del simulador.
- `MirachUITests`: pruebas de interfaz con XCUITest. Lanzan la app con `-uiTestStubbedClient` (API con respuesta fija, sin red) y cubren: la pestaña Movimientos (acordeón de tres paneles con uno abierto y un «Mover» visible que abre la hoja; ignorar un movimiento lo marca «Ignorado» y «Deshacer» lo vuelve a contar), sin sesión aparece el botón de Apple, con sesión guardada aparece el Resumen con los tres buckets (sin el menú temporal de la barra), Perfil muestra nombre y correo y «Cerrar sesión» vuelve al inicio, editar el nombre habilita y confirma «Guardar», eliminar la cuenta exige escribir `ELIMINAR` y vuelve al inicio con el aviso (y cancelar no cierra la sesión), retroceder dos meses llega al mes vacío, la clave vacía muestra el error de configuración, y el flujo de Subir cartola (pestaña, instrucciones, vista previa, «Subir tal cual», descartar con confirmación y PDF protegido) con el archivo inyectado (la pestaña Agregar y «Subir cartola»), registrar un gasto a mano hasta su resumen y volver al Resumen, y borrar un movimiento manual desde la hoja de Movimientos (una fila de cartola no lo ofrece). El formulario de correo se prueba con `-uiTestPasswordLogin` (oculto por defecto; con el flag, una contraseña errónea muestra el mensaje y una correcta entra al Resumen). Sign in with Apple en sí no se puede automatizar.

## Integración continua

El job `ios` de `.github/workflows/ci.yml` corre en `macos-26` (imagen estable con Xcode 26.6, Swift 6.2 y simuladores iPhone 17; Xcode 27 aún es preview en los runners). Solo se ejecuta si cambia `apps/ios/**`, `apps/api/openapi.json`, `design/**`, el validador y el generador de tokens o el propio workflow (en `main` corre siempre), y un job omitido cuenta como éxito en `CI success`. Pasos:

1. Instala XcodeGen 2.46.0 (binario del release, versión fija).
2. Regenera el cliente (`./scripts/generate-api.sh`) y falla si difiere de lo commiteado: avisa que cambió `openapi.json` sin regenerar.
3. `node scripts/check-design-tokens.mjs` (equivale a `pnpm design:check`, sin instalar dependencias).
4. `node --test scripts/generate-ios-tokens.test.mjs`, regenera los tokens (`./scripts/generate-tokens.sh`) y falla si difieren de lo commiteado.
5. Crea un `Secrets.xcconfig` de relleno desde el ejemplo y genera el proyecto.
6. `xcodebuild` (`build-for-testing` y `test-without-building`) en el primer simulador iPhone disponible, con firma ad hoc para el simulador (`CODE_SIGN_IDENTITY=-`): el CI no tiene certificados, y una compilación sin firmar no tiene entitlements, así que el Keychain la rechaza (`-34018`) y fallan los tests que lo usan. Corre en cuatro runners a la vez: el job `ios checks` hace los chequeos de código generado y corre los tests de unidad, y el job `ios` es una matriz `shard: [0, 1, 2]` donde `scripts/ui-test-shard.mjs` reparte los tests de UI de a uno por shard, en un orden estable, y cada runner corre solo los suyos con `-only-testing`. Al agregar un test de UI no hay que tocar nada: el script lo encuentra y lo asigna. Para correr un shard en local: `node scripts/ui-test-shard.mjs <índice> 3` da los argumentos. Cada shard compila con `build-for-testing`, instala la app y la lanza una vez con `simctl` para reducir lo que el primer test paga por el primer lanzamiento (#332), y corre sus tests con `test-without-building`. Límites: 5 minutos por test de UI (`-test-timeouts-enabled`; el más lento tarda unos 2), 25 minutos para la compilación, 5 para el calentamiento y 25 para los tests de UI, y 60 minutos por shard (los clones del simulador en un mismo runner no acortaron el tiempo; los runners separados sí). El límite del paso existe porque un simulador colgado fuera de un test no lo corta el límite por test, y porque un paso que se pasa de su límite falla y conserva el resultado, mientras que un job que llega a los 60 minutos se cancela y lo pierde.

## Estructura

```
apps/ios/
  project.yml            fuente de verdad del proyecto (XcodeGen)
  Package.resolved       versiones exactas de todos los paquetes Swift, transitivos incluidos
  scripts/generate.sh    genera el .xcodeproj
  scripts/generate-api.sh  regenera el cliente de la API desde openapi.json
  scripts/generate-tokens.sh  regenera los tokens de diseño desde design/tokens.json
  Config/                Base.xcconfig y Secrets.example.xcconfig (Secrets.xcconfig no se commitea)
  Mirach/
    App/                 punto de entrada (@main) y composición de dependencias
    Features/InicioDeSesion/  pantalla de inicio de sesión con Apple y, solo para la revisión, correo y contraseña (una carpeta por pantalla del catálogo)
    Features/Sesion/     RootView (elige pantalla según la sesión) y error de configuración
    Features/Resumen/    Resumen del mes: vista, view model, gráfico y filas de bucket
    Features/DetalleBucket/ Detalle de bucket: vista, view model, hoja de reclasificación e íconos
    Features/Categorias/    Categorías y Detalle de categoría: vistas, view models, selector de íconos y textos
    Features/Perfil/        Perfil: vista (con la pantalla de eliminar cuenta), view model y textos
    Features/Plan/          Planes: textos del plan, pantalla de planes y su view model
    Core/Compras/           lo que la app necesita de la tienda (PlusPurchases) y su adaptador de RevenueCat
    Features/SubirCartola/  Subir cartola: vista, view model (máquina de estados) y textos
    Features/RegistroManual/  Agregar (pantalla 06), registrar a mano (formulario y resumen) y sus textos
    Core/Staging/        copia temporal del archivo elegido y reglas de validación
    Core/Formatting/     formatos del catálogo (dinero, puntos base, meses), sin depender del idioma del dispositivo
    Features/Inicio/     línea discreta con la versión del API (`GET /version`)
    Core/Session/        Session, SessionStore (Keychain), SessionController
    Core/API/            protocolo MirachAPI, adaptador y cliente generado (Generated/)
    Core/Networking/     configuración: URL base y timeout
    Core/Design/         tokens de diseño generados (GeneratedTokens.swift)
    Resources/           assets (icono, color de acento y Tokens.xcassets generado)
  MirachTests/           pruebas unitarias
  MirachUITests/         pruebas de interfaz
```

`Info.plist` y `Mirach.entitlements` también los escribe XcodeGen desde `project.yml` en cada `generate` (incluye la capacidad "Sign in with Apple"), así que están en `.gitignore` y no se commitean: la versión (`MARKETING_VERSION`, `CURRENT_PROJECT_VERSION`) y los permisos tienen una sola fuente y no pueden divergir. XcodeGen no necesita que existan de antemano; basta con ejecutar `./scripts/generate.sh` tras clonar.

## Conceptos de SwiftUI de la primera pantalla (versión del API)

- **`@main`**: marca el punto de entrada. `MirachApp` describe la app y su `WindowGroup`, que muestra la primera vista.
- **`View`**: una vista es un `struct` con una propiedad `body` que *describe* la interfaz. SwiftUI la vuelve a calcular cuando cambia el estado.
- **`@Observable`**: macro que hace que una clase (nuestro view model) avise a las vistas cuando cambian sus propiedades. La vista lo guarda con `@State`.
- **`@MainActor`**: obliga a que ese código corra en el hilo principal, el único que puede tocar la interfaz. Con Swift 6 el compilador lo verifica.
- **`async/await`**: permite esperar una respuesta de red sin bloquear la app; `await` marca el punto de espera.
- **`.task`**: modificador que lanza una tarea `async` cuando la vista aparece y la cancela cuando desaparece.

El view model tiene un estado (`idle`, `loading`, `loaded`, `failed`) y la vista simplemente dibuja según ese estado. El inicio de sesión sigue el mismo patrón (`SignInViewModel.State`) y `RootView` lo aplica a toda la app con `SessionController.phase`.
