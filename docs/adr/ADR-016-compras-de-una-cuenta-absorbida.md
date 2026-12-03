---
tipo: adr
proyecto: Mirach
estado: Aceptado
fecha: 2026-12-01
requisitos: [AUTH-07]
---

# ADR-016 — Compras de una cuenta absorbida por una fusión

## Estado

Aceptado (2026-12-01). Decisión del product owner entre tres alternativas. Completa
ADR-014 (fusión de cuentas) y ADR-012 §2 (eventos de la tienda que el API no puede
resolver).

## Contexto

- La app configura RevenueCat con el id interno del usuario antes de cualquier compra
  (ADR-012). Una compra queda registrada en RevenueCat bajo ese id.
- La fusión (ADR-014) mueve los datos de la cuenta de origen a la de destino y borra el
  usuario de origen. La suscripción y los permisos guardados ya pasan al destino (ADR-015).
- RevenueCat no se entera de la fusión: la compra sigue bajo el id de la cuenta absorbida.
  Cada renovación, cancelación o reembolso posterior llega al webhook con ese id.
- El webhook no encuentra al usuario, responde `usuario_desconocido` y no escribe nada. La
  cuenta que sobrevive pierde Plus cuando termina el período ya guardado, aunque la persona
  siga pagando.
- La API REST de RevenueCat no permite preguntar a qué cuenta de Mirach corresponde hoy un
  id que Mirach borró: esa relación solo la conoce Mirach.

## Decisión

1. **El API recuerda cada id absorbido.** La tabla `CuentaAbsorbida` guarda el id de la
   cuenta absorbida (`id`) y la cuenta que sobrevivió (`destinoId`). La fusión escribe la
   fila en su misma transacción, antes de borrar el usuario de origen.
2. **El escritor de derechos traduce el id.** `PrismaDerechosPlusWriter` trata un id sin
   usuario como la cuenta que lo absorbió, si existe una fila. Es el único punto que escribe
   derechos de Plus, así que el webhook y la reconciliación diaria quedan cubiertos sin
   cambios propios.
3. **Una cuenta que existe gana.** Si el evento nombra una cuenta existente y una absorbida,
   se aplica a la existente, como antes de esta decisión.
4. **Las fusiones encadenadas se resuelven al fusionar.** Cuando una cuenta que ya absorbió
   a otras es absorbida, sus filas pasan a apuntar al nuevo destino. La traducción es
   siempre de un solo paso.
5. **Las filas se van con la cuenta que sobrevive.** Al eliminar esa cuenta, la base borra
   sus filas en cascada. Un evento posterior vuelve a ser `usuario_desconocido`.
6. **La tabla no guarda datos personales.** Solo ids internos generados al azar. El id
   absorbido no es llave foránea, porque su usuario ya no existe.
7. **Una transferencia entre la cuenta absorbida y la que la absorbió no cambia nada.** Las
   dos son la misma cuenta y sus derechos ya están unidos.

## Alternativas consideradas

- **La app restaura las compras después de la fusión.** RevenueCat transfiere la compra al
  id que sobrevive y envía un `TRANSFER` que el webhook ya aplica. No agrega secretos ni
  tablas. Se descartó porque depende de que la app llegue a ejecutar la restauración: si se
  cierra a mitad de la fusión, la compra queda huérfana y nadie lo nota.
- **El API pide la transferencia a RevenueCat al fusionar.** Deja a RevenueCat con el id
  correcto. Se descartó porque la clave secreta tendría que estar en el servicio web y con
  permiso de escritura; hoy solo la usa el trabajo diario y solo para leer. Además, una
  falla de RevenueCat tendría que deshacer o dejar a medias una fusión.

## Consecuencias

- RevenueCat sigue mostrando la compra bajo el id absorbido. Quien busque a un cliente en su
  panel debe usar ese id; la relación con la cuenta actual está en `CuentaAbsorbida`.
- La reconciliación diaria consulta a RevenueCat por el id de la cuenta que sobrevive, que
  allí no tiene compras: para esas cuentas no cambia nada y dependen del webhook. Si un
  evento de renovación se pierde, el acceso termina en la fecha guardada.
- La migración `20261201000000_add_cuenta_absorbida` es aditiva: se aplica en producción
  antes de mergear.
- Las fusiones anteriores a esta decisión no dejaron fila. A esa fecha los productos no
  estaban a la venta en la tienda; una compra de prueba hecha antes por una cuenta que
  después fue absorbida no se repara sola.
- El escritor bloquea en un solo pase, en orden de id, las cuentas que el evento nombra y
  las que las absorbieron: el mismo orden que usa la fusión, así que no se esperan entre
  sí. Con los bloqueos tomados vuelve a leer las filas; si una fusión se confirmó mientras
  esperaba, descarta la transacción y empieza de nuevo, hasta tres veces. Al tercer intento
  fallido el webhook responde con error y RevenueCat reintenta.
- En una transferencia, un origen absorbido vale como la cuenta que lo absorbió: sus
  derechos pasan al destino nombrado.

## Referencias

- ADR-012 — Suscripciones y derechos por plan.
- ADR-014 — Fusión de una cuenta anónima con una cuenta existente.
- ADR-015 — Permisos Plus concedidos, prueba sin tarjeta y plan Fundador.
- `odd/tasks/monetizacion-plus.md`, S18 y L44.
