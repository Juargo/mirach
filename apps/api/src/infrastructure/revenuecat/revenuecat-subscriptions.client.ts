import {
  ConsultaSuscripcionesError,
  type IConsultaSuscripcionesTienda,
} from '../../application/ports/consulta-suscripciones-tienda.port';
import { TiendaSuscripcion } from '../../domain/value-objects/plan';
import type { SuscripcionDeTienda } from '../../domain/value-objects/suscripcion-de-tienda';
import { Result } from '../../shared/result';
import { esObjeto, fecha, texto } from './revenuecat-event.mapper';

const BASE_URL = 'https://api.revenuecat.com';
const TIENDAS: Readonly<Record<string, TiendaSuscripcion>> = {
  app_store: TiendaSuscripcion.AppStore,
  play_store: TiendaSuscripcion.PlayStore,
};
const SIN_RENOVAR = 'will_not_renew';
const ESTADOS_EN_GRACIA = new Set(['in_grace_period', 'in_billing_retry']);

const TIMEOUT_MS = 15_000;
/** A longer `Retry-After` is not worth holding the daily job for. */
const MAX_RETRY_AFTER_SECONDS = 60;
/** Customers have a handful of subscriptions; this only stops a loop. */
const MAX_PAGES = 20;

export interface RevenueCatSubscriptionsClientOptions {
  /** v2 secret key (`sk_...`) with read permission on customer information. */
  readonly apiKey: string;
  readonly projectId: string;
  /** Injected so tests never reach the network. */
  readonly fetch: typeof fetch;
  /** Injected so tests do not wait for real. */
  readonly sleep: (ms: number) => Promise<void>;
}

class Fallo extends Error {}

const FORMATO = 'RevenueCat respondió algo que no es el formato esperado';

/** `undefined` and `null` mean "no date"; anything else must be a valid one. */
function vencimiento(valor: unknown): Date | undefined {
  if (valor === undefined || valor === null) {
    return undefined;
  }
  const date = fecha(valor);
  if (date === undefined) {
    throw new Fallo(FORMATO);
  }
  return date;
}

/** `undefined` for a store the API does not sell through. */
function suscripcion(item: unknown): SuscripcionDeTienda | undefined {
  if (!esObjeto(item)) {
    throw new Fallo(FORMATO);
  }
  const tienda = TIENDAS[texto(item.store) ?? ''];
  if (tienda === undefined) {
    return undefined;
  }
  const producto = texto(item.product_id);
  if (producto === undefined || typeof item.gives_access !== 'boolean') {
    throw new Fallo(FORMATO);
  }
  return {
    producto,
    tienda,
    daAcceso: item.gives_access,
    enGracia: ESTADOS_EN_GRACIA.has(texto(item.status) ?? ''),
    seRenueva: item.auto_renewal_status !== SIN_RENOVAR,
    venceEn: vencimiento(item.current_period_ends_at),
  };
}

/**
 * RevenueCatSubscriptionsClient — reads a customer's subscriptions from the
 * RevenueCat REST API v2 (ADR-012 §2). A GET of an unknown customer is a 404,
 * which is "no subscriptions" (v1 would create the customer, v2 does not).
 *
 * Every failure is a `Result.fail`; its message never holds the key or the
 * customer id.
 */
export class RevenueCatSubscriptionsClient implements IConsultaSuscripcionesTienda {
  constructor(private readonly options: RevenueCatSubscriptionsClientOptions) {}

  async suscripciones(
    userId: string,
  ): Promise<Result<SuscripcionDeTienda[], ConsultaSuscripcionesError>> {
    const { projectId } = this.options;
    let ruta: string | undefined =
      `/v2/projects/${encodeURIComponent(projectId)}` +
      `/customers/${encodeURIComponent(userId)}/subscriptions`;
    const encontradas: SuscripcionDeTienda[] = [];

    try {
      for (let pagina = 0; ruta !== undefined; pagina += 1) {
        if (pagina >= MAX_PAGES) {
          throw new Fallo('RevenueCat devolvió demasiadas páginas');
        }
        const cuerpo = await this.pedir(ruta);
        if (cuerpo === undefined) {
          return Result.ok([]);
        }
        if (!esObjeto(cuerpo) || !Array.isArray(cuerpo.items)) {
          throw new Fallo(FORMATO);
        }
        for (const item of cuerpo.items as unknown[]) {
          const encontrada = suscripcion(item);
          if (encontrada !== undefined) {
            encontradas.push(encontrada);
          }
        }
        ruta = this.siguiente(cuerpo.next_page);
      }
      return Result.ok(encontradas);
    } catch (error) {
      return Result.fail(
        new ConsultaSuscripcionesError(
          error instanceof Fallo
            ? error.message
            : 'No se pudo consultar a RevenueCat',
        ),
      );
    }
  }

  /** The path to follow, or `undefined` on the last page. Never leaves RevenueCat. */
  private siguiente(valor: unknown): string | undefined {
    if (valor === undefined || valor === null) {
      return undefined;
    }
    const proxima = texto(valor);
    if (proxima === undefined) {
      throw new Fallo(FORMATO);
    }
    const url = new URL(proxima, BASE_URL);
    if (url.origin !== BASE_URL) {
      throw new Fallo(FORMATO);
    }
    return url.pathname + url.search;
  }

  /** The parsed JSON body; `undefined` for a 404. One retry after a 429. */
  private async pedir(ruta: string, reintento = false): Promise<unknown> {
    let respuesta: Response;
    try {
      respuesta = await this.options.fetch(`${BASE_URL}${ruta}`, {
        headers: {
          Authorization: `Bearer ${this.options.apiKey}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new Fallo('No hubo respuesta de RevenueCat');
    }

    if (respuesta.status === 404) {
      return undefined;
    }
    if (respuesta.status === 429 && !reintento) {
      const cabecera = respuesta.headers.get('Retry-After');
      const segundos = cabecera === null ? Number.NaN : Number(cabecera);
      if (
        Number.isInteger(segundos) &&
        segundos >= 0 &&
        segundos <= MAX_RETRY_AFTER_SECONDS
      ) {
        await this.options.sleep(segundos * 1000);
        return this.pedir(ruta, true);
      }
    }
    if (!respuesta.ok) {
      throw new Fallo(`RevenueCat respondió ${respuesta.status}`);
    }
    try {
      return (await respuesta.json()) as unknown;
    } catch {
      throw new Fallo(FORMATO);
    }
  }
}
