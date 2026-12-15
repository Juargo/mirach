import type { IEmisorEventos } from '../../application/ports/emisor-eventos.port';

/**
 * SinEventos — an emitter that records nothing, for scripts outside the app
 * (seeding the App Store review account): their work is not product usage and
 * must not reach the KPIs (ADR-011 §1).
 */
export class SinEventos implements IEmisorEventos {
  emitir(): void {}
}
