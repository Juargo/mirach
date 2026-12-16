import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ITareasEnSegundoPlano } from '../../application/ports/tareas-en-segundo-plano.port';
import { TareaPeriodica } from './tarea-periodica';

class TareasEnMemoria implements ITareasEnSegundoPlano {
  programadas = 0;
  programar(tarea: () => Promise<void>): void {
    this.programadas += 1;
    void tarea();
  }
}

const DIA_MS = 24 * 60 * 60 * 1000;

describe('TareaPeriodica', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('runs the task at start and then once per interval, in the background', () => {
    const tareas = new TareasEnMemoria();
    const tarea = vi.fn(async () => {});
    const periodica = new TareaPeriodica(tareas, tarea, DIA_MS);

    periodica.iniciar();
    expect(tarea).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(DIA_MS - 1);
    expect(tarea).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(tarea).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(DIA_MS);
    expect(tarea).toHaveBeenCalledTimes(3);
    expect(tareas.programadas).toBe(3);

    periodica.detener();
  });

  it('stops running after detener', () => {
    const tareas = new TareasEnMemoria();
    const tarea = vi.fn(async () => {});
    const periodica = new TareaPeriodica(tareas, tarea, DIA_MS);

    periodica.iniciar();
    periodica.detener();
    vi.advanceTimersByTime(3 * DIA_MS);

    expect(tarea).toHaveBeenCalledTimes(1);
  });

  it('does not start twice', () => {
    const tareas = new TareasEnMemoria();
    const tarea = vi.fn(async () => {});
    const periodica = new TareaPeriodica(tareas, tarea, DIA_MS);

    periodica.iniciar();
    periodica.iniciar();
    vi.advanceTimersByTime(DIA_MS);

    expect(tarea).toHaveBeenCalledTimes(2);
    periodica.detener();
  });
});
