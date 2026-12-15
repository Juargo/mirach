import type { PlataformaApp } from './plataforma-app';

/**
 * Product events (ADR-011 §2). A closed list: a new event adds a name here, a
 * migration that widens the `EventoProducto_nombre_check` CHECK, and its Zod
 * schema: `eventos.schema.ts` for the events the apps send,
 * `evento-servidor.schema.ts` for the ones the API emits.
 */
export enum NombreEventoProducto {
  // Sent by the apps through `POST /api/eventos`.
  /** SOP-03: the answer to «¿te sirvió?» on the summary after an import. */
  RespuestaTeSirvio = 'respuesta_te_sirvio',
  ResumenVisto = 'resumen_visto',
  OnboardingPaso = 'onboarding_paso',
  GuiaBancoAbierta = 'guia_banco_abierta',
  // Emitted by the API's use cases (#389); never accepted from an app.
  CuentaCreada = 'cuenta_creada',
  ConsentimientoAceptado = 'consentimiento_aceptado',
  IngestaPreview = 'ingesta_preview',
  IngestaConfirmada = 'ingesta_confirmada',
  IngestaFallida = 'ingesta_fallida',
  PerfilCambiado = 'perfil_cambiado',
  PlanCambiado = 'plan_cambiado',
  CuentaEliminada = 'cuenta_eliminada',
}

export const NOMBRES_EVENTO_PRODUCTO: readonly NombreEventoProducto[] =
  Object.values(NombreEventoProducto);

export enum RespuestaTeSirvio {
  Si = 'si',
  No = 'no',
}

export const RESPUESTAS_TE_SIRVIO: readonly RespuestaTeSirvio[] =
  Object.values(RespuestaTeSirvio);

export interface EventoRespuestaTeSirvio {
  readonly nombre: NombreEventoProducto.RespuestaTeSirvio;
  readonly ocurridoEn: Date;
  readonly propiedades: { readonly respuesta: RespuestaTeSirvio };
}

/**
 * One event an app sends. Its properties only hold values from closed lists:
 * never amounts, descriptions, emails, category names or any free text
 * (ADR-011 §2).
 */
export type EventoProducto = EventoRespuestaTeSirvio;

/**
 * `cuenta_eliminada`: written after the deletion, with no user and nothing
 * that links to the deleted person (#389).
 */
export interface EventoCuentaEliminada {
  readonly nombre: NombreEventoProducto.CuentaEliminada;
  readonly propiedades: Record<string, never>;
}

/**
 * One event the API emits. The emitter stamps when it happened; the same rule
 * as the app events holds for its properties.
 */
export type EventoServidor = EventoCuentaEliminada;

/**
 * Who an event belongs to: an account, or nobody for `cuenta_eliminada`,
 * whose account is gone with its events.
 */
export type EmisionEventoServidor =
  | {
      readonly userId: string;
      readonly evento: Exclude<EventoServidor, EventoCuentaEliminada>;
    }
  | { readonly userId: null; readonly evento: EventoCuentaEliminada };

/** Where the batch came from, taken from the app headers when valid. */
export interface ContextoEventos {
  readonly plataforma?: PlataformaApp;
  readonly versionApp?: string;
}
