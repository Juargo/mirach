import type { Router } from 'express';
import { ObtenerLecturaMesUseCase } from '../../../application/use-cases/obtener-lectura-mes.use-case';
import { PeriodoInvalidoError } from '../../../domain/errors/periodo-invalido.error';
import { aLecturaMesDto } from '../../http/dto/lectura-mes.dto';
import { resumenQuerySchema } from '../schemas/resumen.schema';

/**
 * registrarLecturaMes — GET /api/resumen/lectura?periodo=YYYY-MM (#326).
 *
 * Same query and the same 400s as GET /api/resumen, so both describe the same
 * month for the same request. `req.userId` comes from the session middleware
 * (RNF-SEC-006); the free plan month window is mounted in `app.ts`.
 */
export function registrarLecturaMes(
  router: Router,
  obtenerLecturaMes: ObtenerLecturaMesUseCase,
): void {
  router.get('/resumen/lectura', async (req, res, next) => {
    try {
      const parsedQuery = resumenQuerySchema.safeParse(req.query);
      if (!parsedQuery.success) {
        res.status(400).json({ message: 'Parámetros de consulta inválidos.' });
        return;
      }

      const result = await obtenerLecturaMes.execute({
        userId: req.userId!, // set by the session middleware
        periodo: parsedQuery.data.periodo,
      });

      if (result.isFail()) {
        const error = result.getError();
        if (error instanceof PeriodoInvalidoError) {
          res.status(400).json({
            message:
              'El período no es válido. Formato esperado: YYYY-MM (ej: 2026-07).',
          });
          return;
        }
        const _exhaustive: never = error;
        void _exhaustive;
        res.status(500).json({ message: 'Error inesperado' });
        return;
      }

      res.status(200).json(aLecturaMesDto(result.getValue()));
    } catch (err) {
      next(err);
    }
  });
}
