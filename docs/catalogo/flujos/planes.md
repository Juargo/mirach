# Plan y suscripción

Plan gratis, prueba de 30 días de Plus y cobro mediante las tiendas (PLA-01 a PLA-09, IMP-24). **Fuera de la v1.0**: por la decisión D1 (25-10-2026), el cobro entra en la v1.1 y la v1.0 sale con Plus gratis para todos. Este flujo se especifica en detalle antes de la v1.1 (#155).

## Pantallas

| N° | Pantalla | Figma | Requisitos | Alcance |
|---|---|---|---|---|
| 15 | Planes | [`91:453`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=91-453) | PLA-01, PLA-03, PLA-04, PLA-05 | v1.1 |
| 32 | Aviso · límite de 2 bancos (plan gratis) | [`138:1022`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=138-1022) | IMP-24 | v1.1 |
| 38 | Inicio · aviso de fin de prueba | [`198:3919`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=198-3919) | PLA-09 | v1.1 |
| 39 | Terminó la prueba · plan gratis | [`146:1158`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=146-1158) | PLA-02, PLA-07, PLA-09 | v1.1 |
| 40 | Error de pago | [`146:1195`](https://www.figma.com/design/NY2IRzO5C4z6Y4NTfuAG2u/Mirach-UI?node-id=146-1195) | PLA-03 | v1.1 |
| 26b, 27b | Categorías · plan gratis | ver [Categorías y patrones](categorias-y-patrones.md) | CLA-09, PLA-01 | v1.1 |

## Endpoints

| Método | Ruta | Cuándo se llama | Códigos relevantes |
|---|---|---|---|
| GET | `/api/plan` | Al mostrar el plan de la cuenta y decidir qué se ofrece | 200, 401 |
| GET | `/api/config` | Al abrir la app, antes de iniciar sesión | 200, 401 |
| POST | `/api/webhooks/revenuecat` | Lo llama RevenueCat, no las apps | 200, 400, 401, 404 |

Reglas de contrato:

- `GET /api/plan` decide si la cuenta tiene Plus (ADR-006): la app muestra esa respuesta y nunca autoriza con lo que informa el SDK de la tienda. Entrega `plan`, `origen`, `producto`, `tienda`, `renueva`, `venceEn`, `prueba` y `fundador` (cupos del plan Fundador, o `null` si no está a la venta; PLA-10).
- `GET /api/config` solo pide la `x-api-key`. Entrega en `planGratis` los límites del plan gratis (PLA-08), además de la versión mínima por plataforma y los flags.
- El webhook no está en `openapi.json`, porque ese archivo genera los clientes de las apps. Se autentica con su propio secreto y responde 404 mientras no esté configurado (ADR-012 §1).
- Antes de activar el cobro, sin `PLUS_BILLING_STARTS_AT` o con una fecha futura, toda cuenta tiene Plus con origen `lanzamiento`. Al activarlo, la prueba de 30 días se deriva de la cuenta y no se guarda (ADR-015 §3, PLA-02).
- Los límites del plan gratis se aplican en el servidor y responden `403` con el código `PLAN_PLUS_REQUERIDO`:
  - Bancos (IMP-24): `preview` y `commit` rechazan un banco nuevo cuando la cuenta ya llegó a `bancosMaximos`.
  - Meses (PLA-01): las consultas por período y la creación de movimientos rechazan un mes anterior a la ventana de `mesesVisibles` meses financieros. `soloMesActual` se mantiene para las apps instaladas.
