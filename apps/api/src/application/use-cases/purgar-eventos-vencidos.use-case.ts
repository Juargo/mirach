import { Result } from '../../shared/result';
import { corteRetencionEventos } from '../../domain/value-objects/retencion-eventos';
import type { ILogger } from '../ports/logger.port';
import type { IPurgaEventos } from '../ports/purga-eventos.port';
import type { IReloj } from '../ports/reloj.port';

/**
 * PurgarEventosVencidosUseCase — the 13-month retention of product events
 * (ADR-011 §2, #389). The API runs it at start and then once a day. A failed
 * delete is a `warn` with the error name only, never an error that stops the
 * server: the next run deletes what this one left.
 */
export class PurgarEventosVencidosUseCase {
  constructor(
    private readonly purga: IPurgaEventos,
    private readonly reloj: IReloj,
    private readonly logger: ILogger,
  ) {}

  async execute(): Promise<Result<number, never>> {
    try {
      const borrados = await this.purga.borrarAnterioresA(
        corteRetencionEventos(this.reloj.ahora()),
      );
      this.logger.info('eventos de producto vencidos borrados', { borrados });
      return Result.ok(borrados);
    } catch (error) {
      this.logger.warn('purga de eventos de producto fallida', {
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
      return Result.ok(0);
    }
  }
}
