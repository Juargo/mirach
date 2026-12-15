# Ayuda y soporte

Resolver dudas frecuentes sin salir de la app, incluida la descarga de la cartola de cada banco, y escribir a soporte con la versión de la app y sin datos financieros (SOP-01, SOP-02).

## Pantallas

| N° | Pantalla | Figma | Requisitos | Alcance |
|---|---|---|---|---|
| 52 | Ayuda y soporte | Sin nodo (Figma ya no se usa) | SOP-01, SOP-02 | v1.0 |
| 17 | Guía de descarga por banco | Ver [Subir una cartola](subir-cartola.md) | IMP-08, SOP-02 | v1.0 |

«¿Te sirvió?» (SOP-03) no forma parte de esta pantalla: es una tarjeta del [Inicio](inicio-y-movimientos.md#estados) que aparece después de confirmar una cartola y envía `POST /api/eventos`.

## Endpoints

Solo `POST /api/eventos` (204, 400, 401): al abrir los pasos de un banco en la guía (17) se envía `guia_banco_abierta` con `banco` y `origen: "ayuda"` (ADR-011 §2, #389); si falla, el evento se pierde sin aviso. Por lo demás la pantalla es estática y el contacto usa la app de correo del dispositivo.

## Acciones

| Acción | Disparo | Éxito | Fallo |
|---|---|---|---|
| Abrir la ayuda | Fila «Ayuda y soporte» de Perfil, antes de la sesión, en toda cuenta cargada (anónima incluida) | Se abre la pantalla 52 | — |
| Ver cómo descargar la cartola | Pregunta «¿Cómo descargo mi cartola?» | Abre la misma guía por banco (17) que abre la pantalla de subida: lista de bancos y luego los pasos | — |
| Ver otra respuesta | Las demás preguntas: bancos y archivos compatibles, si hace falta crear una cuenta (vincular con Apple en iPhone y con Google en Android), cómo eliminar la cuenta y qué datos se guardan | La respuesta se muestra como texto en la pantalla; «Política de privacidad» abre `https://mirachbudget.app/privacidad` | — |
| Escribir a soporte | Botón «Escribir a soporte» | Abre el redactor de correo con destinatario la dirección de soporte (la misma de `/soporte` en el landing), asunto «Soporte Mirach» y un cuerpo con dos líneas vacías, `—` y `Versión de la app: <versión> (<build>) · <iOS\|Android>`. No lleva id, correo, nombre, montos, banco ni movimientos | Sin app de correo: «No encontramos una app de correo. Escríbenos a <dirección>.» |

Reglas:

- El contacto no depende del correo de la cuenta: con Apple o Google la app puede no recibir un correo real (notas del módulo AUTH en los [requisitos funcionales](../../requisitos/requisitos-funcionales-v1.md)).
- La dirección de soporte también se muestra como texto bajo el botón, para copiarla.

## Estados

- Sin estados de carga ni error: la pantalla no llama al API.
- Al pie, «Versión <versión> (<build>)», leída del mismo origen que la cabecera `X-App-Version`.

## Navegación

- Entrada: fila «Ayuda y soporte» de Perfil. Cuando exista la pestaña Ajustes (14), la fila se muestra allí.
- Salida: volver a Perfil; la guía por banco vuelve a la ayuda.

## Notas por plataforma

- iPhone: el correo se abre con `mailto:`; la dirección es seleccionable.
- Android: el correo se abre con `ACTION_SENDTO`.
