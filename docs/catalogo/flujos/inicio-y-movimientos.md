# Inicio y movimientos

Responder «¿mi mes está equilibrado?» en el Inicio, y ver y corregir los movimientos del mes: reclasificar, ver el detalle de un bloque y los ingresos.

## Pantallas

| N° | Pantalla | Figma | Requisitos | Alcance |
|---|---|---|---|---|
| 05 | Inicio | [`189:3751`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=189-3751) | VIS-01–VIS-05, VIS-10, VIS-11, MOV-05, SOP-03 | v1.0 |
| 05b | Inicio · gustos sobre por sin clasificar | [`196:3972`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=196-3972) | VIS-17, regla 14 | v1.0 |
| 05c | Cómo ordenar tu mes | [`194:3773`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=194-3773) | VIS-03, VIS-10 | v1.0 |
| 08 | Movimientos | [`89:196`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=89-196) | MOV-01, MOV-05, IMP-13 | v1.0 |
| 09 | Reclasificar movimiento | [`89:337`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=89-337) | MOV-03, CLA-03 | v1.0 |
| 10 | Detalle de bloque | [`90:232`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=90-232) | VIS-06 | v1.0 |
| 47 | Movimientos · ignorado y sobregiro | [`151:1803`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=151-1803) | MOV-04, regla 15 | v1.0 |
| 13 | Historial (año y comparación) | [`91:269`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=91-269) | VIS-13, VIS-08 | Después (D3, D6) |

Los ingresos del mes (VIS-10, MOV-11) se abren desde la línea «Ingresos del mes» del Inicio.

**Movimientos (08) se construye distinto del nodo de Figma.** En lugar de la lista plana con filtros, la pestaña muestra el mes en tres recuadros, uno por bloque (Necesidades, Gustos, Ahorro), que funcionan como acordeón: los tres encabezados quedan siempre a la vista y solo un recuadro está abierto (Necesidades al entrar), ocupa el alto que dejan los otros dos y se desplaza por dentro. Tocar otro encabezado lo abre y cierra el anterior; el recuadro abierto se conserva al cambiar de mes y al mover. Cada encabezado lleva el nombre del bloque con su total y su porcentaje del ingreso, y el recuadro abierto muestra todas sus categorías (ícono en el color del bloque, nombre, cantidad de movimientos y subtotal) con todos sus movimientos a la vista (descripción completa, fecha, monto y un botón «Mover»). No hay arrastre ni filtros, y los ingresos no aparecen en esta pestaña. La especificación está en `odd/tasks/pestana-movimientos.md`.

## Endpoints

| Método | Ruta | Cuándo se llama | Códigos relevantes |
|---|---|---|---|
| GET | `/api/periodos` | Al abrir el Inicio y tras importar o registrar | 200 `{periodos}`, 401 |
| GET | `/api/resumen` | Al abrir el Inicio y al cambiar de mes | 200, 400, 401 |
| GET | `/api/resumen/lectura` | Junto con cada `GET /api/resumen`, con el mismo `periodo`; si falla, el Inicio se muestra sin la frase, «Datos hasta» ni «Sin gastar» | 200, 400, 401, 403 |
| GET | `/api/buckets/{bucket}/detalle` | Al abrir el detalle de un bloque y tras reclasificar; en Movimientos, una llamada por bloque (las tres en paralelo y con el mismo `periodo`) al abrir, al cambiar de mes y tras mover o deshacer | 200, 400, 401 |
| GET | `/api/ingresos/mes` | Al abrir los ingresos del mes | 200, 400, 401 |
| GET | `/api/traspasos/sugeridos` | En Movimientos, con el mismo `periodo`, para mostrar la entrada a la pantalla 25 ([Subir una cartola](subir-cartola.md#confirmar-traspaso-propio-pantalla-25)); si falla, la entrada no aparece | 200, 400, 401, 403 |
| GET | `/api/categorias` | Al abrir la hoja de reclasificación por primera vez | 200, 401 |
| GET | `/api/transacciones/{id}/parecidos` | Al elegir una categoría en la hoja, antes de guardar (CLA-03) | 200, 400, 404, 503, 401 |
| PATCH | `/api/transacciones/{id}/categoria` | Al confirmar la categoría elegida | 200, 400, 403, 404, 503, 401 |
| POST | `/api/categorias` | Al crear una categoría desde la hoja | 201, 400, 409, 401 |
| POST | `/api/eventos` | Al responder «¿Te sirvió este resumen?» (SOP-03, ADR-011 §2); al cargar un mes del Inicio (`resumen_visto`, #389) | 204, 400, 401 |

`{bucket}` es `Necesidades`, `Deseos` (se muestra «Gustos») o `Ahorro`; `Ingresos` responde 400. El detalle del semáforo heredado (`GET /api/resumen/semaforo`) no se usa: el estado del mes llega con #113.

## Acciones

| Acción | Endpoint | Cuerpo | Éxito | Fallo |
|---|---|---|---|---|
| Abrir el Inicio | `GET /api/resumen` sin `periodo` | — | El API resuelve el último mes con movimientos; se muestra el `periodo` devuelto | Error con reintento |
| Cambiar de mes (flechas que recorren `GET /api/periodos`) | `GET /api/resumen?periodo=AAAA-MM` | — | Reemplaza el contenido; los meses fuera de la lista no tienen datos y las flechas los saltan | 400 se trata como error genérico (la app solo envía valores propios) |
| Tocar un bloque | `GET /api/buckets/{bucket}/detalle?periodo=…` | — | Abre el detalle (10): grupos por categoría ya ordenados por subtotal | Error con reintento |
| Ver los movimientos del mes | `GET /api/buckets/{bucket}/detalle?periodo=…` para los tres bloques | — | Tres encabezados con `total` y `porcentajeBp` del bloque; el recuadro abierto muestra sus `grupos` con todos los movimientos (`descripcion` completa, `fecha`, `monto`); uno con `ignorado: true` lleva el texto «Ignorado» y el monto atenuado, y su etiqueta accesible agrega «ignorado, no cuenta en los totales»; uno con `traspaso: true` (regla 4) lleva el texto «Traspaso», el monto atenuado y la etiqueta «traspaso entre tus cuentas, no cuenta en los totales». Una devolución que el usuario movió a una categoría de gasto (regla 5) llega con `monto` negativo y se muestra con signo menos; el `subtotal` de la categoría también puede ser negativo | Si falla cualquiera de las tres llamadas: error con reintento |
| Mover un movimiento (botón «Mover» de su fila) | Abre la hoja de reclasificación (09) | — | Igual que «Reclasificar un movimiento»; al guardar se recargan los tres bloques y el resumen, y se anuncia «Movido a {bloque} · {categoría}» con la acción «Deshacer» | Igual que «Reclasificar un movimiento» |
| Deshacer el último movimiento | `PATCH /api/transacciones/{id}/categoria` | `{"categoriaId": "<id de la categoría anterior>"}` | Se recargan los tres bloques y el resumen, y el aviso desaparece | Aviso de error; los datos en pantalla se conservan |
| Reclasificar un movimiento (elegir una categoría la marca; se envía al tocar «Guardar») | `PATCH /api/transacciones/{id}/categoria` | `{"categoriaId": "<id elegido>"}` | 200 `{id, categoria, bucket, movidos: 0}`: se anuncia «Movido a {bloque} · {categoría}» y se recargan la lista y el resumen | 400 la categoría ya no existe: mensaje y se recarga el catálogo; 404 el movimiento ya no existe: se recarga la lista |
| Crear una categoría desde la hoja | `POST /api/categorias` | `{"nombre", "bucket", "icono"?}` | 201: vuelve a la hoja elegida; la reclasificación se envía al tocar «Guardar» | 400 `NOMBRE_INVALIDO`, `BUCKET_NO_ASIGNABLE`, `ICONO_INVALIDO`; 409 `NOMBRE_DUPLICADO` |
| Consultar parecidos | `GET /api/transacciones/{id}/parecidos?categoriaId=&periodo=` | — | 200 `{patron, total, existente}`: «Aplicar a “{patron}”» con «{total} movimientos más y los próximos que lleguen»; `patron: null` oculta la casilla (texto con menos de 3 letras o categoría interna) | 400 `PARAMETROS_INVALIDOS`, `PERIODO_INVALIDO`; 404 `TRANSACCION_NO_ENCONTRADA`, `CATEGORIA_NO_ENCONTRADA` |
| Aplicar a parecidos | `PATCH /api/transacciones/{id}/categoria` | `{"categoriaId", "aplicarAParecidos": {"periodo": "YYYY-MM"}}` | 200 `{id, categoria, bucket, movidos}`: en una sola transacción reclasifica el movimiento a mano, crea el patrón sugerido (o lo mueve aquí si vivía en otra categoría, CLA-17) y mueve los parecidos del mes | 400 igual que reclasificar, más `BODY_INVALIDO`, `PATRON_INVALIDO`, `PERIODO_INVALIDO`; 403 `CATEGORIA_INTERNA`; 404 igual que reclasificar; 503 `CATALOGO_NO_DISPONIBLE` |
| Ignorar un movimiento (MOV-04) | En la hoja de reclasificación (09), desde «Mover» o desde la fila del detalle de bloque: «Ignorar movimiento», o «Volver a contarlo» si ya está ignorado | `PATCH /api/transacciones/{id}/ignorado` con `{"ignorado": true\|false}` | Se cierra la hoja y se avisa «Movimiento ignorado» o «Movimiento contado de nuevo» con «Deshacer» (envía lo contrario); se recargan los tres bloques, el Resumen y Categorías. La app no recalcula totales: el movimiento sigue en la lista con su marca y el API ya lo dejó fuera de los totales | 404: cierra la hoja, «Ese movimiento ya no existe.» y recarga; sin red: «No pudimos actualizar el movimiento. Revisa tu conexión e inténtalo de nuevo.»; otro: «No pudimos actualizar el movimiento. Inténtalo de nuevo.»; 401 por el relé único |
| Ver los ingresos del mes | `GET /api/ingresos/mes?periodo=…` | — | Total, cantidad y lista con su origen (banco o «Manual»); la respuesta no trae `periodo`, así que la pantalla usa el mes desde el que se abrió. Un ingreso ignorado lleva el texto «Ignorado» y un sobregiro (regla 15, `sobregiro: true`) el texto «Sobregiro» y un traspaso confirmado (regla 4, `traspaso: true`) el texto «Traspaso»; en todos el monto va atenuado porque el API los deja fuera de los totales | Error con reintento |
| Ignorar un ingreso (MOV-04) | Tocar la fila en los ingresos del mes: diálogo con «Ignorar movimiento», o «Volver a contarlo» si ya está ignorado | `PATCH /api/transacciones/{id}/ignorado` con `{"ignorado": true\|false}` | Aviso «Movimiento ignorado» o «Movimiento contado de nuevo» con «Deshacer» (envía lo contrario); se recargan la lista y el Resumen | Los mismos mensajes que al ignorar un movimiento; el 404 recarga la lista |
| Registrar el mes visto (ADR-011 §2, #389): al abrir el Inicio y al cambiar de mes, no al refrescar, solo si el mes cargó | `POST /api/eventos` | `{"eventos": [{"nombre": "resumen_visto", "ocurridoEn": "<ISO-8601>", "propiedades": {"conDatos": true\|false}}]}`; `conDatos` es `true` cuando se muestra el mes con datos y `false` cuando se muestra el mes vacío (`sinIngreso`) | 204, sin cambios en pantalla | El evento se pierde, sin reintento ni aviso |
| Responder «¿Te sirvió este resumen?» (SOP-03) | `POST /api/eventos` | `{"eventos": [{"nombre": "respuesta_te_sirvio", "ocurridoEn": "<ISO-8601>", "propiedades": {"respuesta": "si"\|"no"}}]}` | 204: la tarjeta se oculta y esa cartola queda respondida | La tarjeta se oculta igual y la cartola queda respondida; la respuesta se pierde, sin reintento ni aviso |
| Descartar la tarjeta (botón «Descartar») | — | — | La tarjeta se oculta, la cartola queda respondida y no se envía nada | — |

Reglas de contrato:

- La identidad de la categoría es siempre su `id`, nunca el nombre (ADR-004).
- En la hoja (09), elegir una categoría solo la marca; nada se envía hasta «Guardar», que está desactivado mientras no haya una elegida. Elegir la categoría que el movimiento ya tiene no deja nada que guardar.
- Si la categoría elegida es de **otro bloque**, al tocar «Guardar» se pide confirmación antes de llamar al API («Este movimiento pasará de {bloque actual} a {bloque nuevo} y cambiará el cálculo del mes»).
- Monto, fecha y descripción no se editan (MOV-03). Los movimientos registrados a mano se borran desde la misma hoja, que ofrece «Eliminar movimiento» solo cuando el movimiento es manual ([Registrar a mano](registro-a-mano.md)).
- La app no calcula porcentajes, estados ni totales: todo sale del API (ADR-001).
- Los eventos de producto solo llevan valores de listas cerradas: nunca montos, glosas, emails ni texto libre (ADR-011 §2). La plataforma y la versión las toma el API de los headers `x-app-platform` y `x-app-version`.

## Estados

- **Inicio vacío** (`sinIngreso: true`): pantalla 11 del [primer uso](primer-uso.md), con «Subir cartola»; el selector de mes sigue disponible.
- **Cargando un mes**: no se muestran datos del mes anterior.
- **Mes con datos** (pantalla 05): el veredicto del mes va como titular y sale de `estadoMes`: «Dentro de la meta» (`bien`), «Cerca del límite» (`cerca`) o «Fuera de la meta» (`sobre`); sin `estadoMes` no se muestra. Cada bloque muestra su estado con marca y palabra (VIS-02): «Bien», «Cerca» o «Fuera». El texto no indica dirección porque `sobre` cubre tanto gastar de más como ahorrar de menos. En la media dona, el anillo de afuera reparte el medio círculo según la parte del ingreso de cada bloque y deja vacío lo no gastado; si el gasto supera el ingreso, se reparte según el total gastado. Bajo el selector de mes va «Datos hasta el 18 de octubre» (`datosHasta`; no se muestra si el mes no tiene movimientos). La frase del mes (`frase.texto`, redactada por el API en plata) va justo bajo el veredicto. «Sin gastar» (`sinGastar`) es una fila bajo la de ingresos y se mantiene con texto grande, cuando la media dona no se muestra. Los tres datos salen de `GET /api/resumen/lectura` (#136). La cantidad en «Desconocido» (`cantidadDesconocido`) todavía no se muestra.
- **Texto grande** (tamaños de accesibilidad en iPhone, escala de fuente 1,3 o más en Android): las barras ocupan todo el ancho y la media dona con su leyenda no se muestra; las barras llevan los mismos datos. El lector de pantalla no lee la dona.
- **«¿Te sirvió este resumen?»** (SOP-03): tarjeta en línea, después de los bloques, con «Sí», «No» y «Descartar». Aparece la primera vez que se ve el Inicio después de confirmar una cartola, una vez por cartola (las apps recuerdan en el dispositivo qué cartolas ya respondieron o descartaron), y se oculta al responder.
- **Detalle vacío** (`grupos` vacío): «Sin movimientos en {mes}».
- **Movimientos, bloque vacío**: el recuadro conserva su encabezado y, al abrirlo, muestra «Sin movimientos».
- **Movimientos, sin «Deshacer»**: el aviso no ofrece la acción cuando el movimiento venía de «Sin categoría» (el API no admite volver a dejarlo sin categoría) ni cuando se guardó con «Aplicar a…» (el patrón y los parecidos movidos no se revierten con una sola llamada). Deshacer deja el movimiento marcado como clasificado a mano.
- **Movimientos con texto grande** (mismos umbrales que el Inicio): la pantalla pasa a ser una sola lista con los tres encabezados y las filas del recuadro abierto.
- **Reclasificando**: el movimiento muestra progreso y no admite otra acción.
- **Confirmación de cambio de bloque**: «Cancelar» cierra la confirmación sin enviar nada; la hoja conserva la categoría elegida y la casilla «Aplicar a…».
- **Error al reclasificar**: el movimiento conserva su categoría anterior.
- **Consulta de parecidos fallida**: solo oculta la casilla; «Guardar» sigue disponible.

## Navegación

- Entrada: pestaña Inicio (y arranque con sesión válida); pestaña Movimientos; desde [Subir una cartola](subir-cartola.md) al terminar.
- Salida: detalle de bloque (10), ingresos del mes, «Confirmar traspaso propio» (25, desde Movimientos cuando hay sugerencias), borrado de un movimiento manual (44, desde la hoja), «Cómo ordenar tu mes» (05c), [Subir una cartola](subir-cartola.md) desde el estado vacío.

## Pendiente en las apps

- Mostrar la cantidad de movimientos en «Desconocido» del mes (`cantidadDesconocido`, MOV-05); el dato ya está en `GET /api/resumen/lectura`, falta definir dónde va.

## Notas por plataforma

- El gráfico no es la única vía a los bloques: las filas de la leyenda son el camino accesible y se mantienen siempre.
- La reclasificación usa una hoja modal con las categorías agrupadas por bloque, con el bloque siempre rotulado.
- Con fuente grande, las cifras no se truncan: la leyenda pasa a una columna.
