import type { Router } from 'express';
import type { RegistrarEventosProductoUseCase } from '../../../application/use-cases/registrar-eventos-producto.use-case';
import type {
  ContextoEventos,
  EventoProducto,
} from '../../../domain/value-objects/evento-producto';
import { appClientLogProps } from '../middleware/app-client-headers';
import { eventosRequestSchema } from '../schemas/eventos.schema';

const BODY_INVALIDO = {
  message: 'Cuerpo de la petición inválido.',
  code: 'BODY_INVALIDO',
};

/** Dependencies of `/api/eventos` (ADR-011 §2). */
export interface EventosGraph {
  readonly registrar: RegistrarEventosProductoUseCase;
}

/**
 * registrarEventos — `POST /api/eventos` (ADR-011 §2, SOP-03). `req.userId!`
 * comes from the session; platform and version come from the app headers and
 * are kept only when valid. A failed parse never echoes the body.
 */
export function registrarEventos(router: Router, graph: EventosGraph): void {
  router.post('/eventos', async (req, res, next) => {
    try {
      const parsed = eventosRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(BODY_INVALIDO);
        return;
      }

      const { appPlatform, appVersion } = appClientLogProps(req.headers);
      const contexto: ContextoEventos = {
        ...(appPlatform !== undefined && { plataforma: appPlatform }),
        ...(appVersion !== undefined && { versionApp: appVersion }),
      };
      const eventos = parsed.data.eventos.map(
        (evento) =>
          ({
            ...evento,
            ocurridoEn: new Date(evento.ocurridoEn),
          }) as EventoProducto,
      );

      await graph.registrar.execute({ userId: req.userId!, contexto, eventos });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });
}
