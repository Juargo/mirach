import { Prisma, type PrismaClient } from '@prisma/client';

import type {
  CambioDerechosAplicable,
  IDerechosPlusWriter,
  ResultadoCambioDerechos,
} from '../../application/ports/derechos-plus-writer.port';
import {
  EstadoSuscripcion,
  MotivoPermiso,
  suscripcionVigente,
  type Suscripcion,
} from '../../domain/value-objects/plan';

type Tx = Prisma.TransactionClient;

const FUNDADOR = MotivoPermiso.Fundador;

/** A merge committed while the transaction waited for its locks. */
class CuentasCambiaron extends Error {}

/** Merges are rare; a third consecutive one on the same accounts is not expected. */
const MAX_INTENTOS = 3;

/**
 * The accounts `ids` stand for, without repeats: first the ones named by their
 * own id, in the order given, then the ones reached through a merge.
 */
function cuentasDe(
  cuentaDe: ReadonlyMap<string, string>,
  ids: readonly string[],
): string[] {
  const directas = ids.filter((id) => cuentaDe.get(id) === id);
  const porFusion = ids
    .map((id) => cuentaDe.get(id))
    .filter((id): id is string => id !== undefined);
  return [...new Set([...directas, ...porFusion])];
}

/**
 * PrismaDerechosPlusWriter — applies one store event to the stored Plus
 * entitlements (ADR-012 §1, ADR-015 §5).
 *
 * Everything runs in one transaction: the `User` rows involved are locked in id
 * order (two events for the same account cannot interleave, and neither can an
 * event and an account merge, which takes the same locks), the event id is
 * recorded, and the change is written. A failure rolls all of it back, so the
 * provider's retry starts clean.
 *
 * Events can arrive late: a change older than what is stored is `obsoleto` and
 * writes nothing but its id. Every query is scoped by a `userId` that came out
 * of the locked rows (RNF-SEC-006).
 */
export class PrismaDerechosPlusWriter implements IDerechosPlusWriter {
  constructor(private readonly prisma: PrismaClient) {}

  async aplicar(
    eventoId: string,
    cambio: CambioDerechosAplicable,
  ): Promise<ResultadoCambioDerechos> {
    for (let intento = 1; ; intento += 1) {
      try {
        return await this.prisma.$transaction((tx) =>
          this.enTransaccion(tx, eventoId, cambio),
        );
      } catch (error) {
        if (!(error instanceof CuentasCambiaron) || intento === MAX_INTENTOS) {
          throw error;
        }
      }
    }
  }

  private async enTransaccion(
    tx: Tx,
    eventoId: string,
    cambio: CambioDerechosAplicable,
  ): Promise<ResultadoCambioDerechos> {
    if (cambio.tipo === 'transferencia') {
      return this.transferir(tx, eventoId, cambio);
    }

    const cuentaDe = await this.bloquearCuentas(tx, cambio.usuarios);
    const [userId] = cuentasDe(cuentaDe, cambio.usuarios);
    if (userId === undefined) {
      return 'usuario_desconocido';
    }
    if (!(await this.registrarEvento(tx, eventoId))) {
      return 'duplicado';
    }
    if (cambio.tipo === 'suscripcion') {
      return this.guardarSuscripcion(
        tx,
        userId,
        cambio.suscripcion,
        cambio.ocurridoEn,
      );
    }
    return cambio.tipo === 'fundador_otorgado'
      ? this.otorgarFundador(tx, userId, cambio.ocurridoEn, cambio.sandbox)
      : this.revocarFundador(tx, userId, cambio.ocurridoEn);
  }

  /**
   * Locks the accounts `ids` stand for and returns which account each id is.
   * An id whose `User` row exists is that account. An id without one may be an
   * account a merge absorbed (ADR-016): it stands for the account that
   * survived. Any other id is absent from the result.
   *
   * Every row, named or reached through a merge, is locked in one pass in id
   * order, the order a merge uses too, so two transactions never wait for each
   * other. The absorbed ids are read again once the locks are held: a merge
   * that committed while this waited moved them, and then nothing here is
   * right any more, so the whole transaction starts over (`CuentasCambiaron`).
   */
  private async bloquearCuentas(
    tx: Tx,
    ids: readonly string[],
  ): Promise<Map<string, string>> {
    const nombrados = [...new Set(ids)];
    const previstas = await this.absorbidas(tx, nombrados);

    const existentes = new Set<string>();
    const aBloquear = new Set([...nombrados, ...previstas.values()]);
    for (const id of [...aBloquear].sort()) {
      if (await this.bloquear(tx, id)) {
        existentes.add(id);
      }
    }

    const cuentaDe = new Map<string, string>();
    const sinCuenta: string[] = [];
    for (const id of nombrados) {
      if (existentes.has(id)) {
        cuentaDe.set(id, id);
      } else {
        sinCuenta.push(id);
      }
    }
    for (const [id, destinoId] of await this.absorbidas(tx, sinCuenta)) {
      if (!existentes.has(destinoId)) {
        throw new CuentasCambiaron();
      }
      cuentaDe.set(id, destinoId);
    }
    return cuentaDe;
  }

  /** Absorbed id → surviving account, for the ids that were absorbed. */
  private async absorbidas(
    tx: Tx,
    ids: readonly string[],
  ): Promise<Map<string, string>> {
    if (ids.length === 0) {
      return new Map();
    }
    const filas = await tx.cuentaAbsorbida.findMany({
      where: { id: { in: [...ids] } },
      select: { id: true, destinoId: true },
    });
    return new Map(filas.map((fila) => [fila.id, fila.destinoId]));
  }

  /** Locks the `User` row; `false` when it does not exist. */
  private async bloquear(tx: Tx, id: string): Promise<boolean> {
    const filas = await tx.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`SELECT "id" FROM "User" WHERE "id" = ${id} FOR UPDATE`,
    );
    return filas.length === 1;
  }

  /** `false` when the event had already been processed. */
  private async registrarEvento(tx: Tx, eventoId: string): Promise<boolean> {
    const { count } = await tx.eventoSuscripcionProcesado.createMany({
      data: [{ id: eventoId }],
      skipDuplicates: true,
    });
    return count === 1;
  }

  private async guardarSuscripcion(
    tx: Tx,
    userId: string,
    suscripcion: Suscripcion,
    ocurridoEn: Date,
  ): Promise<ResultadoCambioDerechos> {
    const actual = await tx.suscripcion.findUnique({
      where: { userId },
      select: { ultimoEventoEn: true },
    });
    if (actual !== null && actual.ultimoEventoEn > ocurridoEn) {
      return 'obsoleto';
    }

    const datos = {
      producto: suscripcion.producto,
      estado: suscripcion.estado,
      tienda: suscripcion.tienda,
      venceEn: suscripcion.venceEn,
      ultimoEventoEn: ocurridoEn,
    };
    await tx.suscripcion.upsert({
      where: { userId },
      create: { userId, ...datos },
      update: datos,
    });
    return 'aplicado';
  }

  private async otorgarFundador(
    tx: Tx,
    userId: string,
    ocurridoEn: Date,
    sandbox: boolean,
  ): Promise<ResultadoCambioDerechos> {
    const where = { userId_motivo: { userId, motivo: FUNDADOR } };
    const actual = await tx.permisoPlan.findUnique({ where });
    // A purchase older than its own refund must not bring the grant back.
    if (actual?.revocadoEn != null && actual.revocadoEn > ocurridoEn) {
      return 'obsoleto';
    }
    if (actual !== null && actual.revocadoEn === null) {
      return 'aplicado';
    }

    const datos = {
      otorgadoEn: ocurridoEn,
      venceEn: null,
      revocadoEn: null,
      sandbox,
    };
    await tx.permisoPlan.upsert({
      where,
      create: { userId, motivo: FUNDADOR, ...datos },
      update: datos,
    });
    return 'aplicado';
  }

  /**
   * A refund with no grant stored still leaves a revoked row: if its purchase
   * arrives later, it is recognised as older and ignored.
   */
  private async revocarFundador(
    tx: Tx,
    userId: string,
    ocurridoEn: Date,
  ): Promise<ResultadoCambioDerechos> {
    const where = { userId_motivo: { userId, motivo: FUNDADOR } };
    const actual = await tx.permisoPlan.findUnique({ where });
    if (actual !== null && actual.otorgadoEn > ocurridoEn) {
      return 'obsoleto';
    }
    if (actual?.revocadoEn != null) {
      return 'aplicado';
    }

    await tx.permisoPlan.upsert({
      where,
      create: {
        userId,
        motivo: FUNDADOR,
        otorgadoEn: ocurridoEn,
        revocadoEn: ocurridoEn,
      },
      update: { revocadoEn: ocurridoEn },
    });
    return 'aplicado';
  }

  /**
   * The store moved the purchases to another account (restore purchases,
   * PLA-05). Only what was bought moves: the subscription and the Fundador
   * grant. The trial and a tester's lifetime grant belong to the account
   * (ADR-015 §3 and §4). The origin always ends without them; the destination
   * keeps its own when it already has one.
   */
  private async transferir(
    tx: Tx,
    eventoId: string,
    cambio: Extract<CambioDerechosAplicable, { tipo: 'transferencia' }>,
  ): Promise<ResultadoCambioDerechos> {
    const cuentaDe = await this.bloquearCuentas(tx, [
      ...cambio.hacia,
      ...cambio.desde,
    ]);
    const [destino] = cuentasDe(cuentaDe, cambio.hacia);
    const origenes = cuentasDe(cuentaDe, cambio.desde).filter(
      (id) => id !== destino,
    );
    if (destino === undefined || origenes.length === 0) {
      return 'usuario_desconocido';
    }
    if (!(await this.registrarEvento(tx, eventoId))) {
      return 'duplicado';
    }

    for (const origen of origenes) {
      await this.moverSuscripcion(tx, origen, destino, cambio.ocurridoEn);
      await this.moverFundador(tx, origen, destino, cambio.ocurridoEn);
    }
    return 'aplicado';
  }

  private async moverSuscripcion(
    tx: Tx,
    origen: string,
    destino: string,
    ocurridoEn: Date,
  ): Promise<void> {
    const delOrigen = await tx.suscripcion.findUnique({
      where: { userId: origen },
    });
    if (delOrigen === null) {
      return;
    }
    const delDestino = await tx.suscripcion.findUnique({
      where: { userId: destino },
    });
    const destinoVigente =
      delDestino !== null &&
      suscripcionVigente(
        {
          estado: delDestino.estado as EstadoSuscripcion,
          venceEn: delDestino.venceEn,
        },
        ocurridoEn,
      );

    if (destinoVigente) {
      await tx.suscripcion.update({
        where: { userId: origen },
        data: {
          estado: EstadoSuscripcion.Vencida,
          venceEn: ocurridoEn,
          ultimoEventoEn: ocurridoEn,
        },
      });
      return;
    }
    // A destination row that no longer gives access makes room for the moved one.
    await tx.suscripcion.deleteMany({ where: { userId: destino } });
    await tx.suscripcion.update({
      where: { userId: origen },
      data: { userId: destino, ultimoEventoEn: ocurridoEn },
    });
  }

  private async moverFundador(
    tx: Tx,
    origen: string,
    destino: string,
    ocurridoEn: Date,
  ): Promise<void> {
    const vigenteDelOrigen = await tx.permisoPlan.count({
      where: { userId: origen, motivo: FUNDADOR, revocadoEn: null },
    });
    if (vigenteDelOrigen === 0) {
      return;
    }
    const delDestino = await tx.permisoPlan.findUnique({
      where: { userId_motivo: { userId: destino, motivo: FUNDADOR } },
    });

    if (delDestino === null) {
      await tx.permisoPlan.updateMany({
        where: { userId: origen, motivo: FUNDADOR },
        data: { userId: destino },
      });
      return;
    }
    // One row per user and reason: the destination's own row takes the grant.
    if (delDestino.revocadoEn !== null) {
      await tx.permisoPlan.updateMany({
        where: { userId: destino, motivo: FUNDADOR },
        data: { otorgadoEn: ocurridoEn, revocadoEn: null },
      });
    }
    await tx.permisoPlan.updateMany({
      where: { userId: origen, motivo: FUNDADOR },
      data: { revocadoEn: ocurridoEn },
    });
  }
}
