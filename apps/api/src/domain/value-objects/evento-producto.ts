import type { TipoConsentimiento } from './consentimiento';
import type { BancoConocido } from './nombre-banco';
import type { PerfilPresupuestoId } from './perfil-presupuesto';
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

/** `resumen_visto`: a month of the summary was loaded (#389). */
export interface EventoResumenVisto {
  readonly nombre: NombreEventoProducto.ResumenVisto;
  readonly ocurridoEn: Date;
  /** Whether the screen showed the month with data (not the empty month). */
  readonly propiedades: { readonly conDatos: boolean };
}

/** The onboarding steps, in order (PER-01). */
export enum PasoOnboarding {
  Ingreso = 'ingreso',
  Perfil = 'perfil',
  Cartola = 'cartola',
}

export const PASOS_ONBOARDING: readonly PasoOnboarding[] =
  Object.values(PasoOnboarding);

/** `onboarding_paso`: an onboarding step was shown (#389). */
export interface EventoOnboardingPaso {
  readonly nombre: NombreEventoProducto.OnboardingPaso;
  readonly ocurridoEn: Date;
  readonly propiedades: { readonly paso: PasoOnboarding };
}

/** Where the bank guide (IMP-08) was opened from. */
export enum OrigenGuiaBanco {
  Ayuda = 'ayuda',
  SubirCartola = 'subir_cartola',
}

export const ORIGENES_GUIA_BANCO: readonly OrigenGuiaBanco[] =
  Object.values(OrigenGuiaBanco);

/** `guia_banco_abierta`: the steps of one bank's guide were opened (#389). */
export interface EventoGuiaBancoAbierta {
  readonly nombre: NombreEventoProducto.GuiaBancoAbierta;
  readonly ocurridoEn: Date;
  readonly propiedades: {
    readonly banco: BancoConocido;
    readonly origen: OrigenGuiaBanco;
  };
}

/**
 * One event an app sends. Its properties only hold values from closed lists:
 * never amounts, descriptions, emails, category names or any free text
 * (ADR-011 §2).
 */
export type EventoProducto =
  | EventoRespuestaTeSirvio
  | EventoResumenVisto
  | EventoOnboardingPaso
  | EventoGuiaBancoAbierta;

/**
 * `cuenta_eliminada`: written after the deletion, with no user and nothing
 * that links to the deleted person (#389).
 */
export interface EventoCuentaEliminada {
  readonly nombre: NombreEventoProducto.CuentaEliminada;
  readonly propiedades: Record<string, never>;
}

/** How an account was created (`cuenta_creada`). */
export enum MetodoAlta {
  Anonima = 'anonima',
  Apple = 'apple',
  Google = 'google',
}

export const METODOS_ALTA: readonly MetodoAlta[] = Object.values(MetodoAlta);

/** `cuenta_creada`: only when this request created the user. */
export interface EventoCuentaCreada {
  readonly nombre: NombreEventoProducto.CuentaCreada;
  readonly propiedades: { readonly metodo: MetodoAlta };
}

/** `consentimiento_aceptado`: a new version accepted, never a repeat. */
export interface EventoConsentimientoAceptado {
  readonly nombre: NombreEventoProducto.ConsentimientoAceptado;
  readonly propiedades: { readonly tipo: TipoConsentimiento };
}

/** What a save of the budget profile changed (`perfil_cambiado`). */
export enum CambioPerfil {
  /** The profile or its goals. */
  Perfil = 'perfil',
  DiaCorte = 'dia_corte',
  /** The declared income: whether it changed, never the amount. */
  Ingreso = 'ingreso',
}

export const CAMBIOS_PERFIL: readonly CambioPerfil[] =
  Object.values(CambioPerfil);

/**
 * `perfil_cambiado`: the budget profile after the save (its id, never custom
 * goals) and what changed. A save that changes nothing emits nothing.
 */
export interface EventoPerfilCambiado {
  readonly nombre: NombreEventoProducto.PerfilCambiado;
  readonly propiedades: {
    readonly perfil: PerfilPresupuestoId;
    readonly cambios: readonly CambioPerfil[];
  };
}

/** The file format of a statement, from its extension. */
export enum FormatoCartola {
  Pdf = 'pdf',
  Xlsx = 'xlsx',
}

export const FORMATOS_CARTOLA: readonly FormatoCartola[] =
  Object.values(FormatoCartola);

/** Where an import failed (`ingesta_fallida`). */
export enum EtapaIngesta {
  Preview = 'preview',
  Commit = 'commit',
}

export const ETAPAS_INGESTA: readonly EtapaIngesta[] =
  Object.values(EtapaIngesta);

/**
 * Why an import failed (`ingesta_fallida`): one code per domain error, so the
 * success rate per bank and format can be split by cause (ADR-011 §1).
 */
export enum CodigoFallaIngesta {
  ExtensionNoPermitida = 'extension_no_permitida',
  BancoNoReconocido = 'banco_no_reconocido',
  EstructuraInvalida = 'estructura_invalida',
  NormalizacionInvalida = 'normalizacion_invalida',
  PdfInvalido = 'pdf_invalido',
  PdfEscaneado = 'pdf_escaneado',
  PdfExcedeLimite = 'pdf_excede_limite',
  PdfProtegido = 'pdf_protegido',
  CartolaTarjetaNoSoportada = 'cartola_tarjeta_no_soportada',
  RangoFechasInvalido = 'rango_fechas_invalido',
  SinMovimientos = 'sin_movimientos',
  EdicionesInvalidas = 'ediciones_invalidas',
  CatalogoIncompleto = 'catalogo_incompleto',
  CatalogoNoDisponible = 'catalogo_no_disponible',
  PlanPlusRequerido = 'plan_plus_requerido',
  ErrorInterno = 'error_interno',
}

export const CODIGOS_FALLA_INGESTA: readonly CodigoFallaIngesta[] =
  Object.values(CodigoFallaIngesta);

/** `ingesta_preview`: a preview that succeeded. */
export interface EventoIngestaPreview {
  readonly nombre: NombreEventoProducto.IngestaPreview;
  readonly propiedades: {
    readonly banco: BancoConocido;
    readonly formato: FormatoCartola;
  };
}

/**
 * `ingesta_confirmada`: a statement whose movements were stored. The counts
 * feed the classification quality KPI (ADR-011 §1): the spending rows stored
 * and those of them in the default "Desconocido" (`ConteoClasificacion`).
 */
export interface EventoIngestaConfirmada {
  readonly nombre: NombreEventoProducto.IngestaConfirmada;
  readonly propiedades: {
    readonly banco: BancoConocido;
    readonly formato: FormatoCartola;
    readonly movimientos: number;
    readonly desconocidos: number;
  };
}

/**
 * `ingesta_fallida`: a preview or a commit that failed. `banco` is absent
 * when the failure came before the bank was detected, `formato` when the
 * file has no allowed extension.
 */
export interface EventoIngestaFallida {
  readonly nombre: NombreEventoProducto.IngestaFallida;
  readonly propiedades: {
    readonly etapa: EtapaIngesta;
    readonly codigo: CodigoFallaIngesta;
    readonly banco?: BancoConocido;
    readonly formato?: FormatoCartola;
  };
}

/**
 * One event the API emits. The emitter stamps when it happened; the same rule
 * as the app events holds for its properties.
 */
export type EventoServidor =
  | EventoCuentaCreada
  | EventoConsentimientoAceptado
  | EventoIngestaPreview
  | EventoIngestaConfirmada
  | EventoIngestaFallida
  | EventoPerfilCambiado
  | EventoCuentaEliminada;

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
