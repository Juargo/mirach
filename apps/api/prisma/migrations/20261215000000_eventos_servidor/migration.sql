-- ADR-011 §2 (#389): the server events and the remaining app events join the
-- closed list, and `cuenta_eliminada` is stored without a user because the
-- account and its events are already gone. Widening only: safe to apply
-- before the deploy, and the running code keeps writing what it writes today.

-- AlterTable
ALTER TABLE "EventoProducto" ALTER COLUMN "userId" DROP NOT NULL;

-- Widen the closed list of names (Prisma does not model the CHECK).
ALTER TABLE "EventoProducto" DROP CONSTRAINT "EventoProducto_nombre_check";
ALTER TABLE "EventoProducto" ADD CONSTRAINT "EventoProducto_nombre_check" CHECK ("nombre" IN ('respuesta_te_sirvio', 'resumen_visto', 'onboarding_paso', 'guia_banco_abierta', 'cuenta_creada', 'consentimiento_aceptado', 'ingesta_preview', 'ingesta_confirmada', 'ingesta_fallida', 'perfil_cambiado', 'plan_cambiado', 'cuenta_eliminada'));

-- Only `cuenta_eliminada` may have no user.
ALTER TABLE "EventoProducto" ADD CONSTRAINT "EventoProducto_userId_check" CHECK ("userId" IS NOT NULL OR "nombre" = 'cuenta_eliminada');
