import type { PlataformaApp } from './plataforma-app';

/**
 * Product events the apps send (ADR-011 §2). A closed list: a new event adds a
 * name here, its Zod schema in `eventos.schema.ts` and a migration that widens
 * the `EventoProducto_nombre_check` CHECK.
 */
export enum NombreEventoProducto {
  /** SOP-03: the answer to «¿te sirvió?» on the summary after an import. */
  RespuestaTeSirvio = 'respuesta_te_sirvio',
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
 * One event. Its properties only hold values from closed lists: never amounts,
 * descriptions, emails, category names or any free text (ADR-011 §2).
 */
export type EventoProducto = EventoRespuestaTeSirvio;

/** Where the batch came from, taken from the app headers when valid. */
export interface ContextoEventos {
  readonly plataforma?: PlataformaApp;
  readonly versionApp?: string;
}
