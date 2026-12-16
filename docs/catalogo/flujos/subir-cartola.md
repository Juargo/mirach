# Subir una cartola

Importar una cartola (`.xlsx` o `.pdf`) de Banco de Chile, BancoEstado, BCI, Santander o Itaú (Itaú solo `.pdf`) en dos pasos: vista previa sin guardar, revisión opcional fila por fila, y confirmación (IMP-19). Nada se guarda hasta confirmar.

## Pantallas

| N° | Pantalla | Figma | Requisitos | Alcance |
|---|---|---|---|---|
| 06 | Agregar transacción (elige subir cartola o registrar a mano) | [`63:87`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=63-87) | IMP-01, MOV-02 | v1.0 |
| 16 | Consentimiento de cartolas | [`114:442`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=114-442) | PRI-02, PRI-03 | v1.0 |
| 17 | Guía por banco | [`114:476`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=114-476) | IMP-08 | v1.0 |
| 03 | Subir cartola | [`3:66`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=3-66) | IMP-01, IMP-23, PRI-03 | v1.0 |
| 18 | Procesando cartola | [`114:510`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=114-510) | IMP-10 | v1.0 |
| 04 | Vista previa | [`3:69`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=3-69) | IMP-04, IMP-20 | v1.0 |
| 24 | Revisión fila por fila | [`114:763`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=114-763) | IMP-19, IMP-21 | v1.0 |
| 25 | Confirmar traspaso propio | [`114:909`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=114-909) | CLA-04, regla 4 | v1.0 (#142) |
| 19 | Inicio · cartola lista (segundo plano) | [`198:3594`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=198-3594) | IMP-10 | v1.0 |
| 20 | Error · formato no aceptado | [`114:630`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=114-630) | IMP-01, IMP-06 | v1.0 |
| 21 | Error · PDF escaneado | [`114:663`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=114-663) | IMP-06 | v1.0 |
| 22 | Error · la cartola no calza con el banco | [`114:696`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=114-696) | IMP-14, IMP-15 | v1.0 |
| 23 | Cartola ya cargada | [`114:731`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=114-731) | IMP-05, IMP-20 | v1.0 |
| 37 | Error · estado de cuenta de tarjeta | [`144:1097`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=144-1097) | IMP-02, regla 3 | v1.0 (#115) |
| 12 | Cartola con contraseña | [`90:368`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=90-368) | IMP-11 | v1.0 |
| 12b | Contraseña incorrecta | [`181:3707`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=181-3707) | IMP-11 | v1.0 |
| 32 | Aviso · límite de 2 bancos (plan gratis) | [`138:1022`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=138-1022) | IMP-24 | v1.1 ([planes](planes.md)) |

## Endpoints

| Método | Ruta | Cuándo se llama | Códigos relevantes |
|---|---|---|---|
| POST | `/api/ingestas/preview` | Al elegir el archivo; con contraseña al reintentar; al repetir la vista previa tras crear una categoría | 200, 400, 401, 409, 500, 503 |
| POST | `/api/ingestas/commit` | Al «Subir tal cual» o «Confirmar» | 201, 400, 401, 409, 500, 503 |
| GET | `/api/categorias` | Al llegar a la vista previa (da nombre a las categorías sugeridas y alimenta la revisión) | 200, 401 |
| POST | `/api/categorias` | Al crear una categoría desde una fila | 201, 400, 409, 401 |
| GET | `/api/periodos` | Al terminar la importación (el Inicio se recarga) | 200, 401 |
| GET | `/api/traspasos/sugeridos` | Al terminar la importación, para mostrar la entrada a la pantalla 25; en la pantalla 25, al abrirla y tras un error que obliga a recargar | 200, 400, 401, 403 |
| POST | `/api/traspasos` | Al «Confirmar» un par en la pantalla 25 | 201, 400, 401, 404, 409 |
| DELETE | `/api/traspasos/{id}` | Al «Deshacer» un traspaso recién confirmado | 204, 401, 404 |
| POST | `/api/eventos` | Al abrir los pasos de un banco en la guía (17): `guia_banco_abierta` con `banco` y `origen: "subir_cartola"` (ADR-011 §2, #389); si falla, el evento se pierde sin aviso | 204, 400, 401 |
| POST | `/api/traspasos/descartados` | Al tocar «No es traspaso» en la pantalla 25 | 204, 400, 401, 404 |

## Acciones

Máquina de estados de la subida:

| Estado | Entra por | Sale por |
|---|---|---|
| `inicial` | Abrir la pantalla; «Subir otra cartola»; descartar | Elegir archivo |
| `previsualizando` | Archivo válido elegido, o «Reintentar» con contraseña | `decidiendo`, `ya-cargada`, `protegido`, `error-previa` |
| `protegido` | 400 `PDF_PROTEGIDO` o `PDF_PASSWORD_INCORRECTA` | Enviar contraseña, o cambiar de archivo |
| `error-previa` | Cualquier otro fallo de la vista previa | «Reintentar» o elegir otro archivo; con `PDF_ESCANEADO` (pantalla 21), `BANCO_NO_RECONOCIDO` (pantalla 22) o `CARTOLA_TARJETA_NO_SOPORTADA` (pantalla 37) solo elegir otro archivo, porque reintentar el mismo archivo da el mismo error |
| `ya-cargada` | Vista previa correcta con `resumen.nuevas == 0` y `resumen.totalFilas > 0` (pantalla 23) | Elegir otro archivo; no se puede confirmar |
| `decidiendo` | Vista previa correcta | «Subir tal cual» (a `subiendo`), «Revisar y editar» (a `revisando`), «Descartar» (con confirmación, a `inicial`). Muestra el resumen de clasificación (ver [Estados](#estados)) |
| `revisando` | «Revisar y editar» | «Confirmar» (a `subiendo`), «Descartar» (con confirmación) |
| `subiendo` | Confirmar la importación | `exito` o `error-importacion` |
| `error-importacion` | Fallo del commit | «Reintentar» (a `subiendo`), volver a revisar |
| `exito` | Commit 201 | «Ver resumen», «Subir otra cartola» |

| Acción | Endpoint | Cuerpo | Éxito | Fallo |
|---|---|---|---|---|
| Elegir archivo | Ninguno | — | El selector filtra `.xlsx` y `.pdf` como ayuda visual; la validación real la hace el servidor (IMP-23) | — |
| Vista previa | `POST /api/ingestas/preview` | Multipart: `file` (obligatorio) y `password` (solo si ya se pidió, ver [PDF protegido](#pdf-protegido)) | 200: pasa a `decidiendo` y carga el catálogo con `GET /api/categorias` | 400 genérico (archivo, estructura, tamaño, y por ahora también `PDF_EXCEDE_LIMITE`: más de 50 páginas o más de 10 segundos de lectura, ADR-009): pantalla 20 o el `message` del servidor; 400 `PDF_ESCANEADO`: pantalla 21, «Este PDF es una imagen escaneada y no podemos leer sus movimientos. Descarga la cartola desde la web o la app de tu banco y vuelve a subirla.»; 400 `BANCO_NO_RECONOCIDO`: pantalla 22, «No reconocimos el banco de esta cartola. Mirach lee cartolas de Banco de Chile, BancoEstado, BCI, Santander e Itaú.»; 400 `CARTOLA_TARJETA_NO_SOPORTADA`: pantalla 37, «Este archivo es un estado de cuenta de tarjeta de crédito. Mirach todavía no los lee: sube la cartola de tu cuenta corriente, cuenta vista o CuentaRUT.»; 400 `SIN_MOVIMIENTOS`: «No encontramos movimientos en el archivo»; 400 `PDF_PROTEGIDO`/`PDF_PASSWORD_INCORRECTA`: `protegido`; 409 `CATALOGO_INCOMPLETO`: copia propia (brecha 5); 503 `CATALOGO_NO_DISPONIBLE`: «No se pudo analizar ahora, intenta de nuevo» con reintento |
| Subir tal cual | `POST /api/ingestas/commit` | Multipart: `file`, `edits` = `[]`, `password` si corresponde | 201: `exito` | Ver errores de confirmación abajo |
| Cambiar la categoría de una fila | Ninguno hasta confirmar | Se guarda en memoria como `{rowIndex, categoriaId}` | La fila muestra la categoría elegida | — |
| Crear una categoría desde una fila | `POST /api/categorias` | `{"nombre", "bucket", "icono"?, "patrones"?}`; los patrones son siempre de tipo «contiene» (CLA-14) | 201: la fila queda con esa categoría; se repite la vista previa con el mismo archivo y contraseña para que sus patrones reclasifiquen otras filas, conservando las ediciones manuales, y se informa ««X» se aplicó a N filas más» | 400 `NOMBRE_INVALIDO`, `BUCKET_NO_ASIGNABLE`, `ICONO_INVALIDO`, `PATRON_INVALIDO`; 409 `NOMBRE_DUPLICADO` o `PATRON_DUPLICADO` (en los errores de patrón anidado el cuerpo trae `indice`) |
| Confirmar | `POST /api/ingestas/commit` | Multipart: `file`, `edits` = texto JSON con **solo las filas tocadas** `[{"rowIndex": 3, "categoriaId": "..."}]` (hasta 256 KB), `password` si corresponde | 201 `CommitIngestaResponse` (`totalTransacciones`, `duplicadosOmitidos`): `exito` | En todos los fallos **no se guardó nada** (IMP-18) |
| Descartar | Ninguno | — | Pide confirmación («Se perderá la revisión»); vuelve a `inicial` y borra archivo, ediciones y contraseña de la memoria | — |

Reglas de contrato:

- **Sin identificador de vista previa.** El API no guarda la vista previa: `commit` recibe el archivo otra vez. La app conserva el archivo (y la contraseña, si hizo falta) en memoria mientras dure el flujo y los reenvía en cada llamada.
- Solo se envían ediciones con un `categoriaId` real; la v1 nunca envía `categoriaId: null`. Las filas sin edición se clasifican en el servidor.
- Una fila de ingreso (`abono > 0` y `cargo == 0`) se muestra como «Ingreso» en su propia sección, no es editable y nunca se envía en `edits` (IMP-21).
- Sin coincidencia con ningún patrón, una fila que no es ingreso queda en «Gustos · Desconocido» (CLA-13).
- Las filas con `esDuplicado: true` se muestran marcadas («Ya cargado»), no son editables y el servidor las omite (IMP-20). `duplicadosOmitidos` del commit puede ser mayor que el de la vista previa.
- Las propiedades `estructura` y `muestra` de la vista previa están obsoletas: se usan `resumen` y `filas`.
- **Resumen de clasificación** (`resumen.clasificacion`, opcional en el contrato aunque el servidor siempre lo emite desde que existe; si falta, la app no muestra el acordeón): el API agrupa las filas nuevas y suma el dinero; la app solo lo pinta, nunca suma montos. `ingresos` (`cantidad`, `total` como string decimal, suma de `abono`), `buckets` (solo los que tienen filas, en el orden fijo Necesidades, `Deseos`, Ahorro; cada uno con `cantidad`, `total` = suma de `cargo` y sus `categorias` ordenadas por `total` descendente y luego por nombre, cada una con `categoriaId`, `nombre`, `cantidad`, `total` y `filas` = los `rowIndex` de sus movimientos, ascendentes) y `desconocidos` (filas de gasto que cayeron en la «Desconocido» por defecto, CLA-13). Las filas con `esDuplicado: true` no entran en ningún grupo ni conteo. Un bucket que la app no conoce se omite; un `total` que no es dinero invalida la vista previa completa, igual que un monto de fila.
- Errores de `commit`: 400 por archivo o estructura: `message` del servidor y volver a `inicial`; 400 `PDF_ESCANEADO`, `BANCO_NO_RECONOCIDO` o `CARTOLA_TARJETA_NO_SOPORTADA`: la misma copia de las pantallas 21, 22 y 37, sin «Reintentar»; 400 por `edits` (índice fuera de rango o categoría fuera del catálogo): mensaje genérico, recargar el catálogo y volver a revisar; 409 `CATALOGO_INCOMPLETO`: error permanente de la cuenta, copia propia «No pudimos importar tu cartola por un problema de tu cuenta. El archivo está bien y no se importó nada», sin reintento automático; 500 y 503: «Reintentar».

### Confirmar traspaso propio (pantalla 25)

Regla 4: un cargo en una cuenta propia y un abono del mismo monto en otra cuenta propia, con hasta 3 días de diferencia, parecen un traspaso. El API los sugiere y la app solo pide confirmar; nunca busca pares ni recalcula totales.

- **Entrada:** tras una importación exitosa, si `GET /api/traspasos/sugeridos` del mes importado (o del último mes, sin `periodo`) trae al menos un par, la pantalla de éxito muestra «Revisar {n} traspaso(s) posible(s)». Lo mismo en [Movimientos](inicio-y-movimientos.md) para el mes que se ve. Si la llamada falla o no trae pares, la entrada no aparece y nada se bloquea.
- **Contenido:** título «Confirmar traspaso propio» y la explicación «Estos movimientos parecen un traspaso entre tus cuentas. Si lo confirmas, no cuentan como ingreso ni gasto.». Cada par muestra el monto, «Sale de {origen}» con la descripción y la fecha del cargo, y «Llega a {origen}» con las del abono. Sin pares: «No hay traspasos por confirmar este mes.».
- **Confirmar:** `POST /api/traspasos` con `{cargoId, abonoId}`. El par sale de la lista y se avisa «Traspaso confirmado» con «Deshacer», que llama a `DELETE /api/traspasos/{id}` con el `id` recibido y vuelve a leer las sugerencias.
- **«No es traspaso»:** `POST /api/traspasos/descartados`. El par sale de la lista para siempre y se avisa «No volveremos a sugerir este par.», sin «Deshacer» (el API no ofrece cómo revertirlo).
- **Errores:** 409 «Uno de estos movimientos ya está en otro traspaso.», 404 «Ese movimiento ya no existe.» y 400 «Estos movimientos ya no forman un traspaso.» (los tres recargan la lista); sin red «No pudimos guardar el cambio. Revisa tu conexión e inténtalo de nuevo.»; otro «No pudimos guardar el cambio. Inténtalo de nuevo.»; 401 por el relé único.
- **Al volver:** la pantalla de origen recarga sus datos. Un traspaso confirmado sigue en las listas con la marca «Traspaso» y el monto atenuado; el API ya lo dejó fuera de todos los totales.

### PDF protegido

Ambos endpoints aceptan el campo multipart **`password`**, opcional; ausente o vacío significa «sin protección». Flujo reactivo (IMP-11):

1. Se envía el archivo sin `password`. Si es un PDF protegido, el API responde 400 `PDF_PROTEGIDO`.
2. La app pasa a `protegido` (pantalla 12) y muestra un campo de texto oculto con «Reintentar».
3. «Reintentar» repite la vista previa con `password`. Si es incorrecta, 400 `PDF_PASSWORD_INCORRECTA` (pantalla 12b): se vuelve a pedir y el campo conserva el foco.
4. Con la vista previa correcta, la contraseña se conserva solo en memoria y se reenvía en **cada** llamada posterior.
5. La contraseña nunca se guarda en disco, en el almacenamiento seguro ni en registros; se descarta al descartar, al cambiar de archivo, al terminar y al cerrar la sesión. Es una credencial del banco, no de Mirach.

## Estados

- **Cargando**: «Generando vista previa…» y «Subiendo movimientos…» (pantalla 18); los controles se deshabilitan para evitar envíos dobles.
- **Vacío** (`inicial`): formatos `.xlsx` o `.pdf`, bancos soportados y la promesa de PRI-03 (no se piden claves; el archivo se borra después de procesarlo).
- **Guía por banco** (pantalla 17, IMP-08): desde el estado vacío, el enlace opcional «¿Cómo descargo mi cartola?» abre la lista de los cinco bancos («Elige tu banco para ver los pasos.») y, al elegir uno, sus pasos numerados. No agrega un paso a la subida ni elige el banco: la detección sigue saliendo del archivo (IMP-02). Los pasos están en `GuiaBanco` de cada app, con el mismo texto; solo los de Banco de Chile salen de una página oficial, y se irán afinando.
- **Error con reintento**: `error-previa`, `protegido`, `error-importacion`; el mensaje permanece visible y recibe el foco del lector de pantalla. Las pantallas 21, 22 y 37 no ofrecen «Reintentar», solo «Elegir otro archivo».
- **Cartola ya cargada** (`ya-cargada`, pantalla 23): «Esta cartola ya estaba cargada: sus N movimientos ya están en Mirach y no hay nada nuevo que importar.», con N = `resumen.duplicadosDetectados` («su único movimiento ya está en Mirach» cuando N es 1), y solo «Elegir otro archivo».
- **Éxito** (`exito`): «N movimientos importados de {banco}», duplicados omitidos si hay, «Ver resumen del mes» y «Subir otra cartola», más la entrada a la pantalla 25 cuando hay traspasos sugeridos (ver [Confirmar traspaso propio](#confirmar-traspaso-propio-pantalla-25)). Si el procesamiento terminó en segundo plano, el Inicio muestra el aviso de la pantalla 19: una franja con borde, «Tu cartola de {banco} está lista» y la acción «Revisar ›», distinta del aviso de ingreso, que va sin borde junto a «Ingresos del mes». El resto de la pantalla es el Inicio de [Inicio y movimientos](inicio-y-movimientos.md).
- **Vista previa** (`decidiendo`, pantalla 04): bajo la tarjeta del banco y los contadores, una línea dice cuántas filas quedaron sin clasificar («3 movimientos quedaron en Desconocido», «1 movimiento quedó en Desconocido» o «Todos los movimientos quedaron clasificados.») y debajo un acordeón de solo lectura con tres niveles, todo plegado al inicio: «Ingresos» aparte (cantidad y total, se despliega a sus movimientos), luego un grupo por bucket (punto de color, nombre, cantidad y total de gasto) que se despliega a sus categorías (nombre, cantidad y total) y cada categoría a sus movimientos (descripción, fecha corta y monto). Los datos salen de `resumen.clasificacion`; tocar un movimiento no hace nada: editar es «Revisar y editar». Con `desconocidos > 0`, «Revisar y editar» pasa a ser el botón principal y «Subir tal cual» el secundario; con 0 se mantiene el orden habitual. Lector de pantalla: cada cabecera es un solo elemento («Gustos. 5 movimientos. Gasto de $105.490») con estado desplegado/contraído.
- **Catálogo no disponible en la revisión**: «Subir tal cual» sigue disponible; «Revisar y editar» queda deshabilitada con «Reintentar».
- **Reclasificación en curso** tras crear una categoría: «Actualizando la vista previa con la nueva categoría…».
- **Confirmación de descarte**: obligatoria, haya ediciones o no.

## Navegación

- Entrada: «+ Agregar transacción» → 06 → subir cartola; acción del Inicio vacío (11); tercer paso del onboarding. El consentimiento (16) se pide antes de la primera importación (PRI-02).
- Salida: [Inicio](inicio-y-movimientos.md) con «Ver resumen del mes» (sin `periodo`: el API muestra el último mes con movimientos); [Historial de importaciones](importaciones-y-cuenta.md). Salir con una revisión a medias pide confirmación.

## Pendiente en el API

- Brecha 20 (#129): coincidencia sin tildes.

## Notas por plataforma

- iPhone: el archivo se elige con `UIDocumentPicker`, también desde Archivos, iCloud Drive o la hoja de compartir. Hay que abrir el recurso con acceso de seguridad y copiarlo a un temporal propio para el reenvío en `commit`, y borrarlo al terminar.
- Android: el archivo se recibe con el selector de documentos del sistema o con «Compartir» desde la app del banco o el correo; mismo manejo de la copia temporal.
- En ambas: si la app pasa a segundo plano durante la subida, la solicitud puede cancelarse: se muestra `error-importacion` con «Reintentar» (un commit que falla no guarda nada, así que reintentar es seguro). No hay borrador de revisión persistente.
