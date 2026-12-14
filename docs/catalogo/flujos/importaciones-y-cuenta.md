# Importaciones, privacidad y cuenta

Ver las importaciones y deshacer una equivocada, exportar los datos, cerrar sesión y eliminar la cuenta (IMP-09, IMP-22, PRI-04, AUTH-04, AUTH-05, AUTH-06).

## Pantallas

| N° | Pantalla | Figma | Requisitos | Alcance |
|---|---|---|---|---|
| 45 | Historial de importaciones | [`151:1511`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=151-1511) | IMP-09 | v1.0 |
| 46 | Detalle de importación | [`151:1687`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=151-1687) | IMP-09, IMP-22 | v1.0 |
| 33 | Exportar mis datos | [`142:1096`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=142-1096) | PRI-04 | v1.0 |
| 35 | Eliminar cuenta | [`142:1172`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=142-1172) | AUTH-05 | v1.0 (la variante «con Plus activo» aplica desde la v1.1) |
| 36 | Cuenta eliminada | [`142:1209`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=142-1209) | AUTH-05 | v1.0 |
| 34 | Permiso para leer cartolas | [`142:1140`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=142-1140) | PRI-06 (por verificar) | v1.1 (#156) |

Cerrar sesión y cerrar sesión en todos los dispositivos están en Ajustes (14).

## Endpoints

| Método | Ruta | Cuándo se llama | Códigos relevantes |
|---|---|---|---|
| GET | `/api/ingestas` | Al abrir el historial y al refrescar | 200, 401 |
| GET | `/api/ingestas/{id}` | Al abrir el detalle de una importación (46) | 200, 404, 401 |
| DELETE | `/api/ingestas/{id}` | Al confirmar la eliminación de una importación | 204, 404, 401 |
| POST | `/api/auth/logout` | Al cerrar sesión | 204 |
| DELETE | `/api/sesiones` | Al confirmar «Cerrar sesión en todos los dispositivos» | 204, 401, 409 |
| DELETE | `/api/cuenta` | Al confirmar la eliminación de la cuenta | 204, 400, 401 |

## Acciones

| Acción | Endpoint | Cuerpo | Éxito | Fallo |
|---|---|---|---|---|
| Ver importaciones | `GET /api/ingestas` | — | Lista con `banco` («Banco no identificado» si es `null`), `nombreArchivo`, `fecha`, `totalTransacciones`, `estado` (`PROCESADA` o `FALLIDA`, con texto y marca) y `motivoFallo` | Error con reintento |
| Ver el detalle de una importación | `GET /api/ingestas/{id}` | — | Al tocar una fila del historial. Encabezado con `banco`, `nombreArchivo`, `fecha` y `estado`. Si es `PROCESADA`: «Período» (`resumen.desde`–`resumen.hasta`), «Movimientos», «Cargos» y «Abonos» (`resumen.totalCargos` y `resumen.totalAbonos`, enteros exactos como texto, que suman todo lo que trajo la cartola, marcados incluidos), y la lista de `transacciones`, la más antigua primero, con la misma forma que en `GET /api/movimientos` y sus marcas, sin la acción «Mover». Si es `FALLIDA`: «Esta cartola no se pudo procesar.» y el motivo, sin resumen ni lista. Botón «Eliminar cartola», con la misma confirmación y el mismo camino que la fila | 404 (no existe o es de otro usuario): «Esta cartola ya no existe.», se cierra el detalle y se recarga la lista; red o 5xx: error con «Reintentar»; 401 por el relé único |
| Eliminar una importación | `DELETE /api/ingestas/{id}` | — | 204: la fila desaparece, se anuncia y se recarga la lista; el Inicio se recarga al volver. Los movimientos manuales no se tocan | 404 ya no existe: se quita de la lista; otro fallo: «No se pudo eliminar la importación» y la fila vuelve a estar disponible |
| Exportar mis datos | Fila «Exportar mis datos» en Perfil, sobre «Eliminar cuenta» | `GET /api/movimientos/exportar` | Un archivo CSV con todos los movimientos del usuario, en todos los planes y sin la ventana del plan gratis: UTF-8 con BOM, separador `;`, columnas `Fecha;Descripción;Monto;Bloque;Categoría;Origen;Ignorado`, monto entero con signo (gasto negativo) y nombre `mirach-movimientos-AAAA-MM-DD.csv`. La app lo guarda tal cual en un archivo temporal y abre la hoja de compartir del sistema; mientras descarga, la fila muestra un indicador y queda deshabilitada | Sin red: «No pudimos exportar tus datos. Revisa tu conexión e inténtalo de nuevo.»; otro: «No pudimos exportar tus datos. Inténtalo de nuevo.»; 401 por el relé único |
| Cerrar sesión | `POST /api/auth/logout` | — | 204: se borra el token y se abre la bienvenida | El token se borra localmente aunque la llamada falle; no hay error visible |
| Cerrar sesión en todos los dispositivos | `DELETE /api/sesiones` | — | Botón debajo de «Cerrar sesión», solo en cuentas vinculadas. Antes pide confirmar: «¿Cerrar sesión en todos los dispositivos?», «Se cerrará la sesión en este y en todos tus otros dispositivos. Tendrás que volver a entrar en cada uno.», con «Cerrar sesión en todos» y «Cancelar». 204: se borra el token y se abre la bienvenida; los demás dispositivos reciben 401 en su siguiente llamada | A diferencia de «Cerrar sesión», no se cierra la sesión local si el servidor falla: 409 `CUENTA_ANONIMA`, red o 5xx muestran «No pudimos cerrar las sesiones. Revisa tu conexión e intenta de nuevo.» y la sesión sigue abierta; 401 por el relé único |
| Eliminar la cuenta | `DELETE /api/cuenta` | `{"confirmacion": "ELIMINAR"}` | 204: se borra todo lo local y se muestra la pantalla 36 | 400 `CONFIRMACION_INVALIDA`: no se borró nada (copia propia, brecha 7); 401: se lleva a la bienvenida sin confirmar el borrado; red o 5xx: «No se pudo eliminar la cuenta» con reintento, y nada se da por borrado |

Reglas de contrato:

- Eliminar una importación pide confirmación con la consecuencia: `PROCESADA`, «Se eliminarán {N} movimientos de {banco} ({fecha}). Esta acción no se puede deshacer»; `FALLIDA`, «Se eliminará esta importación fallida». Es la única forma de corregir datos de una cartola (IMP-22).
- Eliminar la cuenta pasa por una confirmación escrita: la persona escribe `ELIMINAR` y el botón final se habilita solo con ese texto, que se envía tal cual. El API revoca el token de Sign in with Apple antes de borrar (ADR-006).
- El orden de la lista es el que entrega el API, la más reciente primero (brecha 9).

## Estados

- **Historial vacío**: «No hay cartolas cargadas» con «Subir cartola».
- **Eliminando**: la fila o el botón quedan deshabilitados con progreso; la eliminación de la cuenta no se puede cancelar una vez enviada.
- **Importación fallida**: se muestra con su motivo; su detalle no tiene resumen ni movimientos, y lo único que admite es eliminarla.

## Navegación

- Entrada: Ajustes (14). Desde el historial (45), cada fila abre su detalle (46); al eliminar desde el detalle se vuelve al historial.
- Salida: [Subir una cartola](subir-cartola.md) desde el historial vacío; la [bienvenida](primer-uso.md) tras cerrar sesión o eliminar la cuenta.

## Notas por plataforma

- Eliminar una importación se ofrece con deslizar y también con un botón accesible en la fila.
- La confirmación de la cuenta desactiva autocorrección, mayúscula automática y sugerencias.
- Las dos tiendas exigen poder eliminar la cuenta desde la app; la acción debe ser fácil de encontrar en Ajustes.
