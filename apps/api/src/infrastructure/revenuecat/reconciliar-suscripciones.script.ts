import 'dotenv/config';
import { setTimeout as esperar } from 'node:timers/promises';

import {
  ReconciliarSuscripcionesUseCase,
  type ResumenReconciliacion,
} from '../../application/use-cases/reconciliar-suscripciones.use-case';
import { appLogger } from '../logging/app-logger';
import { createPrismaClient } from '../persistence/create-prisma-client';
import { PrismaDerechosPlusWriter } from '../persistence/prisma-derechos-plus.writer';
import { PrismaSuscripcionesPorVencerReader } from '../persistence/prisma-suscripciones-por-vencer.reader';
import { RevenueCatSubscriptionsClient } from './revenuecat-subscriptions.client';

/**
 * reconciliar-suscripciones.script.ts (ADR-012 §2, S17) — daily job: asks
 * RevenueCat about the subscriptions that are about to expire and stores what
 * it answers. Meant for the Render cron job `mirach-reconcile-plus`
 * (`node dist/...`), which is commented out in `render.yaml` until there are
 * subscribers; until then it only runs by hand with `pnpm api plus:reconcile`.
 *
 * Needs REVENUECAT_API_KEY, REVENUECAT_PROJECT_ID and DATABASE_URL or
 * DIRECT_URL. Exit code 1 when any account failed or the job could not run.
 * It is a routine job, not a backfill: no production acknowledgement.
 */

export interface Salida {
  log(mensaje: string): void;
  error(mensaje: string): void;
}

type Entorno = Readonly<Record<string, string | undefined>>;

export interface ConfiguracionRevenueCat {
  readonly apiKey: string;
  readonly projectId: string;
}

/** The names of the missing variables, or the configuration. */
export function leerConfiguracion(
  env: Entorno,
): ConfiguracionRevenueCat | { faltan: string[] } {
  const apiKey = env.REVENUECAT_API_KEY?.trim();
  const projectId = env.REVENUECAT_PROJECT_ID?.trim();
  const faltan = [
    apiKey ? undefined : 'REVENUECAT_API_KEY',
    projectId ? undefined : 'REVENUECAT_PROJECT_ID',
  ].filter((nombre): nombre is string => nombre !== undefined);
  return apiKey && projectId ? { apiKey, projectId } : { faltan };
}

export function formatearResumen(resumen: ResumenReconciliacion): string {
  return (
    `reconciliación: ${resumen.revisadas} revisadas, ` +
    `${resumen.cambiadas} cambiadas, ${resumen.sinCambio} sin cambio, ` +
    `${resumen.fallidas} fallidas`
  );
}

/** Runs the job and returns the exit code. */
export async function ejecutar(
  casoDeUso: Pick<ReconciliarSuscripcionesUseCase, 'execute'>,
  salida: Salida,
): Promise<number> {
  try {
    const resumen = await casoDeUso.execute();
    salida.log(formatearResumen(resumen));
    return resumen.fallidas > 0 ? 1 : 0;
  } catch {
    salida.error('reconciliación falló: no se pudo leer ni guardar en la base');
    return 1;
  }
}

/** Real wiring; returns the exit code. */
export async function main(
  env: Entorno = process.env,
  salida: Salida = console,
): Promise<number> {
  const configuracion = leerConfiguracion(env);
  if ('faltan' in configuracion) {
    salida.error(
      `reconciliación requiere ${configuracion.faltan.join(' y ')} en el entorno.`,
    );
    return 1;
  }
  const connectionString = env.DIRECT_URL || env.DATABASE_URL;
  if (!connectionString) {
    salida.error(
      'reconciliación requiere DATABASE_URL o DIRECT_URL en el entorno.',
    );
    return 1;
  }

  const prisma = createPrismaClient({
    DATABASE_URL: connectionString,
    DIRECT_URL: undefined,
  });
  try {
    return await ejecutar(
      new ReconciliarSuscripcionesUseCase(
        new PrismaSuscripcionesPorVencerReader(prisma),
        new RevenueCatSubscriptionsClient({
          ...configuracion,
          fetch,
          sleep: (ms) => esperar(ms),
        }),
        new PrismaDerechosPlusWriter(prisma),
        { ahora: () => new Date() },
        appLogger,
      ),
      salida,
    );
  } finally {
    await prisma.$disconnect();
  }
}

// Runs only as a script, not when imported by a spec.
if (require.main === module) {
  void main().then((codigo) => {
    process.exitCode = codigo;
  });
}
