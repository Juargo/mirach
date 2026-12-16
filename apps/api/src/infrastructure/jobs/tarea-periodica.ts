import type { ITareasEnSegundoPlano } from '../../application/ports/tareas-en-segundo-plano.port';

/**
 * TareaPeriodica — runs a task when the server starts and then every
 * `intervaloMs`, always through the background tasks: a failure is logged
 * there and the shutdown drains a run in progress. The timer is `unref`, so
 * it never keeps the process alive. On the free plan Render puts the service
 * to sleep; a daily task then runs again at the next start.
 */
export class TareaPeriodica {
  private temporizador: NodeJS.Timeout | undefined;

  constructor(
    private readonly tareas: ITareasEnSegundoPlano,
    private readonly tarea: () => Promise<void>,
    private readonly intervaloMs: number,
  ) {}

  iniciar(): void {
    if (this.temporizador !== undefined) return;
    this.tareas.programar(this.tarea);
    this.temporizador = setInterval(
      () => this.tareas.programar(this.tarea),
      this.intervaloMs,
    );
    this.temporizador.unref();
  }

  detener(): void {
    clearInterval(this.temporizador);
    this.temporizador = undefined;
  }
}
