import type { IConsultaSuscripcionesTienda } from '../ports/consulta-suscripciones-tienda.port';
import type { IDerechosPlusWriter } from '../ports/derechos-plus-writer.port';
import type { ILogger } from '../ports/logger.port';
import type { IReloj } from '../ports/reloj.port';
import type {
  ISuscripcionesPorVencerReader,
  SuscripcionPorVencer,
} from '../ports/suscripciones-por-vencer-reader.port';
import { suscripcionAReconciliar } from '../../domain/value-objects/suscripcion-de-tienda';

export interface ResumenReconciliacion {
  readonly revisadas: number;
  readonly cambiadas: number;
  readonly sinCambio: number;
  readonly fallidas: number;
}

const MS_POR_HORA = 3_600_000;
/** Hacia atrás cubre corridas que fallaron; hacia adelante, hasta la próxima. */
const HORAS_ATRAS = 72;
const HORAS_ADELANTE = 24;

type Resultado = 'cambiada' | 'sin_cambio' | 'fallida';

/**
 * ReconciliarSuscripcionesUseCase — trabajo diario (ADR-012 §2, S17): para cada
 * suscripción que vence pronto consulta al proveedor y guarda lo que él dice,
 * por el mismo escritor que usa el webhook. Un fallo de una cuenta se cuenta y
 * no detiene a las demás.
 *
 * El log nunca lleva el id del usuario ni el id del evento (lo contiene).
 */
export class ReconciliarSuscripcionesUseCase {
  constructor(
    private readonly guardadas: ISuscripcionesPorVencerReader,
    private readonly tienda: IConsultaSuscripcionesTienda,
    private readonly derechos: IDerechosPlusWriter,
    private readonly reloj: IReloj,
    private readonly logger: ILogger,
  ) {}

  async execute(): Promise<ResumenReconciliacion> {
    const ahora = this.reloj.ahora();
    const pendientes = await this.guardadas.entre(
      new Date(ahora.getTime() - HORAS_ATRAS * MS_POR_HORA),
      new Date(ahora.getTime() + HORAS_ADELANTE * MS_POR_HORA),
    );

    const cuentas = { cambiada: 0, sin_cambio: 0, fallida: 0 };
    for (const guardada of pendientes) {
      cuentas[await this.reconciliar(guardada, ahora)] += 1;
    }
    return {
      revisadas: pendientes.length,
      cambiadas: cuentas.cambiada,
      sinCambio: cuentas.sin_cambio,
      fallidas: cuentas.fallida,
    };
  }

  private async reconciliar(
    guardada: SuscripcionPorVencer,
    ahora: Date,
  ): Promise<Resultado> {
    try {
      const consulta = await this.tienda.suscripciones(guardada.userId);
      if (consulta.isFail()) {
        return this.fallo(consulta.getError().message);
      }
      const nueva = suscripcionAReconciliar(consulta.getValue(), ahora);
      if (
        nueva === undefined ||
        (nueva.estado === guardada.estado &&
          nueva.venceEn.getTime() === guardada.venceEn.getTime())
      ) {
        return 'sin_cambio';
      }
      const resultado = await this.derechos.aplicar(
        `reconciliacion:${guardada.userId}:${ahora.toISOString()}`,
        {
          tipo: 'suscripcion',
          usuarios: [guardada.userId],
          // La API v2 informa el id interno del producto en el proveedor, no
          // el de la tienda: se conserva el que ya estaba guardado.
          suscripcion: { ...nueva, producto: guardada.producto },
          ocurridoEn: ahora,
        },
      );
      return resultado === 'aplicado' ? 'cambiada' : 'sin_cambio';
    } catch {
      return this.fallo('error inesperado al guardar');
    }
  }

  private fallo(motivo: string): Resultado {
    this.logger.warn('No se pudo reconciliar una suscripción', { motivo });
    return 'fallida';
  }
}
