import type { Router } from 'express';
import type { SugerirTraspasosUseCase } from '../../../application/use-cases/sugerir-traspasos.use-case';
import type { ConfirmarTraspasoUseCase } from '../../../application/use-cases/confirmar-traspaso.use-case';
import type { DeshacerTraspasoUseCase } from '../../../application/use-cases/deshacer-traspaso.use-case';
import type { DescartarTraspasoUseCase } from '../../../application/use-cases/descartar-traspaso.use-case';
import { PeriodoInvalidoError } from '../../../domain/errors/periodo-invalido.error';
import { TransaccionNoEncontradaError } from '../../../domain/errors/transaccion-no-encontrada.error';
import { TraspasoInvalidoError } from '../../../domain/errors/traspaso-invalido.error';
import { TraspasoYaConfirmadoError } from '../../../domain/errors/traspaso-ya-confirmado.error';
import { TraspasoNoEncontradoError } from '../../../domain/errors/traspaso-no-encontrado.error';
import { aTraspasosSugeridosDto } from '../../http/dto/traspasos-sugeridos.dto';
import {
  traspasoParRequestSchema,
  traspasosSugeridosQuerySchema,
} from '../schemas/traspasos.schema';
import { responderErrorTraducido } from './responder-error-traducido';

export interface CasosDeUsoTraspasos {
  readonly sugerir: SugerirTraspasosUseCase;
  readonly confirmar: ConfirmarTraspasoUseCase;
  readonly deshacer: DeshacerTraspasoUseCase;
  readonly descartar: DescartarTraspasoUseCase;
}

const BODY_INVALIDO = {
  message: 'Cuerpo de la petición inválido.',
  code: 'BODY_INVALIDO',
};
const MENSAJE_TRANSACCION_NO_ENCONTRADA =
  'La transacción no existe o no pertenece al usuario autenticado.';

/**
 * registrarTraspasos — own-account transfers (rule 4).
 *
 * GET    /api/traspasos/sugeridos?periodo=YYYY-MM → suggested pairs.
 * POST   /api/traspasos            {cargoId, abonoId} → 201 {id}; 404 when a
 *   movement is not the caller's (merged with "missing", anti-enumeration);
 *   400 TRASPASO_INVALIDO when the criteria fail; 409 TRASPASO_YA_CONFIRMADO
 *   when a movement is already in a transfer.
 * DELETE /api/traspasos/:id        → 204 (undo); 404 when not the caller's.
 * POST   /api/traspasos/descartados {cargoId, abonoId} → 204, idempotent; 404
 *   when a movement is not the caller's.
 *
 * `userId` only comes from the session middleware. A malformed body is 400
 * BODY_INVALIDO and no use case runs.
 */
export function registrarTraspasos(
  router: Router,
  casos: CasosDeUsoTraspasos,
): void {
  router.get('/traspasos/sugeridos', async (req, res, next) => {
    try {
      const query = traspasosSugeridosQuerySchema.safeParse(req.query);
      if (!query.success) {
        res.status(400).json({
          message: 'Parámetros de consulta inválidos.',
          code: 'PARAMETROS_INVALIDOS',
        });
        return;
      }

      const result = await casos.sugerir.execute({
        userId: req.userId!, // guaranteed by the session middleware
        periodo: query.data.periodo,
      });

      if (result.isFail()) {
        const error: PeriodoInvalidoError = result.getError();
        responderErrorTraducido(res, {
          status: 400,
          code: 'PERIODO_INVALIDO',
          message: error.message,
        });
        return;
      }

      res.status(200).json(aTraspasosSugeridosDto(result.getValue()));
    } catch (err) {
      next(err);
    }
  });

  router.post('/traspasos', async (req, res, next) => {
    try {
      const body = traspasoParRequestSchema.safeParse(req.body);
      if (!body.success) {
        res.status(400).json(BODY_INVALIDO);
        return;
      }

      const result = await casos.confirmar.execute({
        userId: req.userId!,
        ...body.data,
      });

      if (result.isFail()) {
        const error = result.getError();
        if (error instanceof TransaccionNoEncontradaError) {
          responderErrorTraducido(res, {
            status: 404,
            message: MENSAJE_TRANSACCION_NO_ENCONTRADA,
          });
          return;
        }
        if (error instanceof TraspasoInvalidoError) {
          responderErrorTraducido(res, {
            status: 400,
            code: 'TRASPASO_INVALIDO',
            message: error.message,
          });
          return;
        }
        if (error instanceof TraspasoYaConfirmadoError) {
          responderErrorTraducido(res, {
            status: 409,
            code: 'TRASPASO_YA_CONFIRMADO',
            message: error.message,
          });
          return;
        }
        const _exhaustive: never = error;
        void _exhaustive;
        responderErrorTraducido(res, {
          status: 500,
          message: 'Error inesperado',
        });
        return;
      }

      res.status(201).json({ id: result.getValue().id });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/traspasos/:id', async (req, res, next) => {
    try {
      const result = await casos.deshacer.execute({
        userId: req.userId!,
        traspasoId: req.params.id,
      });

      if (result.isFail()) {
        const error: TraspasoNoEncontradoError = result.getError();
        responderErrorTraducido(res, { status: 404, message: error.message });
        return;
      }

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  router.post('/traspasos/descartados', async (req, res, next) => {
    try {
      const body = traspasoParRequestSchema.safeParse(req.body);
      if (!body.success) {
        res.status(400).json(BODY_INVALIDO);
        return;
      }

      const result = await casos.descartar.execute({
        userId: req.userId!,
        ...body.data,
      });

      if (result.isFail()) {
        responderErrorTraducido(res, {
          status: 404,
          message: MENSAJE_TRANSACCION_NO_ENCONTRADA,
        });
        return;
      }

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });
}
