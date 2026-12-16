import { describe, expect, it } from 'vitest';
import type { IPurgaEventos } from '../ports/purga-eventos.port';
import type { IReloj } from '../ports/reloj.port';
import { FakeLogger } from '../../../test/support/logger.double';
import { PurgarEventosVencidosUseCase } from './purgar-eventos-vencidos.use-case';

class PurgaEnMemoria implements IPurgaEventos {
  cortes: Date[] = [];
  falla: Error | null = null;
  constructor(private readonly borrados: number) {}
  async borrarAnterioresA(corte: Date): Promise<number> {
    this.cortes.push(corte);
    if (this.falla) throw this.falla;
    return this.borrados;
  }
}

const reloj: IReloj = { ahora: () => new Date('2026-12-15T10:30:00.000Z') };

describe('PurgarEventosVencidosUseCase (ADR-011 §2, 13-month retention)', () => {
  it('deletes the events older than 13 months and reports how many', async () => {
    const purga = new PurgaEnMemoria(7);
    const logger = new FakeLogger();

    const resultado = await new PurgarEventosVencidosUseCase(
      purga,
      reloj,
      logger,
    ).execute();

    expect(resultado.getValue()).toBe(7);
    expect(purga.cortes).toEqual([new Date('2025-11-15T10:30:00.000Z')]);
    expect(logger.calls).toEqual([
      {
        level: 'info',
        message: 'eventos de producto vencidos borrados',
        context: { borrados: 7 },
      },
    ]);
  });

  it('logs a warn with the error name and never fails when the delete throws', async () => {
    const purga = new PurgaEnMemoria(0);
    purga.falla = new TypeError('connection lost');
    const logger = new FakeLogger();

    const resultado = await new PurgarEventosVencidosUseCase(
      purga,
      reloj,
      logger,
    ).execute();

    expect(resultado.isOk()).toBe(true);
    expect(resultado.getValue()).toBe(0);
    expect(logger.calls).toEqual([
      {
        level: 'warn',
        message: 'purga de eventos de producto fallida',
        context: { errorName: 'TypeError' },
      },
    ]);
  });

  it('never logs the error message, only its name', async () => {
    const purga = new PurgaEnMemoria(0);
    purga.falla = new Error('postgresql://user:secret@host/db unreachable');
    const logger = new FakeLogger();

    await new PurgarEventosVencidosUseCase(purga, reloj, logger).execute();

    expect(JSON.stringify(logger.calls)).not.toContain('secret');
    expect(logger.calls[0]?.context).toEqual({ errorName: 'Error' });
  });
});
