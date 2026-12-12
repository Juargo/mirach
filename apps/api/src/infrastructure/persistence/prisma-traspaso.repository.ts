import { Prisma, type PrismaClient } from '@prisma/client';
import { Result } from '../../shared/result';
import {
  ITraspasoSugeridosReader,
  ITraspasoWriter,
  LecturaTraspaso,
} from '../../application/ports/traspaso.port';
import { ICryptoService } from '../../application/ports/crypto-service.port';
import { PeriodoMes } from '../../domain/value-objects/periodo-mes';
import {
  TOLERANCIA_TRASPASO_DIAS,
  type FilaTraspaso,
} from '../../domain/value-objects/traspaso';
import { TraspasoYaConfirmadoError } from '../../domain/errors/traspaso-ya-confirmado.error';
import { TraspasoNoEncontradoError } from '../../domain/errors/traspaso-no-encontrado.error';
import { filtroFechaPeriodo } from './periodo-filtro';
import { SIN_TRASPASO, enTraspaso } from './traspaso-filtro';

const MS_POR_DIA = 86_400_000;

/** Rows that can be one side of a transfer: a pure charge or a pure credit, not excluded from the books. */
const ELEGIBLES = {
  ignorado: false,
  sobregiro: false,
  ...SIN_TRASPASO,
  OR: [
    { cargo: { gt: 0n }, abono: 0n },
    { abono: { gt: 0n }, cargo: 0n },
  ],
} satisfies Prisma.TransaccionWhereInput;

function desplazar(fecha: Date, dias: number): Date {
  return new Date(fecha.getTime() + dias * MS_POR_DIA);
}

/**
 * PrismaTraspasoSugeridosReader — ITraspasoSugeridosReader (rule 4).
 *
 * Two reads of the user's eligible rows (structural `account: { userId }`):
 * the ids that fall in the period (the same `filtroFechaPeriodo` the month
 * list uses) and the rows within 3 days around it, so a pair that straddles
 * the edge of the period still finds its partner. `descripcion` is decrypted
 * here (ADR-009). Rejected pairs are read scoped by the user too.
 */
export class PrismaTraspasoSugeridosReader implements ITraspasoSugeridosReader {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly crypto: ICryptoService,
  ) {}

  async leer(userId: string, periodo: PeriodoMes): Promise<LecturaTraspaso> {
    const desde = desplazar(
      periodo.ingresoDesde < periodo.desde
        ? periodo.ingresoDesde
        : periodo.desde,
      -TOLERANCIA_TRASPASO_DIAS,
    );
    const hasta = desplazar(
      periodo.ingresoHasta > periodo.hasta
        ? periodo.ingresoHasta
        : periodo.hasta,
      TOLERANCIA_TRASPASO_DIAS,
    );

    const [filas, enPeriodo] = await Promise.all([
      this.prisma.transaccion.findMany({
        where: {
          account: { userId }, // USER ISOLATION — structural
          fecha: { gte: desde, lt: hasta },
          ...ELEGIBLES,
        },
        select: {
          id: true,
          accountId: true,
          fecha: true,
          descripcion: true,
          cargo: true,
          abono: true,
          ignorado: true,
          sobregiro: true,
          account: { select: { banco: true } },
        },
        orderBy: [{ fecha: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.transaccion.findMany({
        where: {
          account: { userId }, // USER ISOLATION — structural
          ...filtroFechaPeriodo(periodo),
          ...ELEGIBLES,
        },
        select: { id: true },
      }),
    ]);

    const descartados = await this.prisma.traspasoDescartado.findMany({
      where: {
        cargoId: { in: filas.map((f) => f.id) },
        cargo: { account: { userId } }, // USER ISOLATION — structural
      },
      select: { cargoId: true, abonoId: true },
    });

    return {
      filas: filas.map((f) => ({
        id: f.id,
        cuentaId: f.accountId,
        fecha: f.fecha,
        descripcion: this.crypto.decrypt(f.descripcion),
        cargo: f.cargo,
        abono: f.abono,
        ignorado: f.ignorado,
        sobregiro: f.sobregiro,
        enTraspaso: false, // the read already left out rows in a transfer
        origen: f.account.banco || 'Manual',
      })),
      idsEnPeriodo: new Set(enPeriodo.map((f) => f.id)),
      descartados,
    };
  }
}

/**
 * PrismaTraspasoWriter — ITraspasoWriter (rule 4). Every lookup that starts
 * from a user input isolates by `userId` in the WHERE (RNF-SEC-006): a row of
 * another user is indistinguishable from a missing one.
 */
export class PrismaTraspasoWriter implements ITraspasoWriter {
  constructor(private readonly prisma: PrismaClient) {}

  async buscarFilas(
    userId: string,
    ids: ReadonlyArray<string>,
  ): Promise<ReadonlyArray<FilaTraspaso>> {
    const filas = await this.prisma.transaccion.findMany({
      where: { id: { in: [...ids] }, account: { userId } }, // STRUCTURAL isolation
      select: {
        id: true,
        accountId: true,
        fecha: true,
        cargo: true,
        abono: true,
        ignorado: true,
        sobregiro: true,
        traspasoComoCargo: { select: { id: true } },
        traspasoComoAbono: { select: { id: true } },
      },
    });
    return filas.map((f) => ({
      id: f.id,
      cuentaId: f.accountId,
      fecha: f.fecha,
      cargo: f.cargo,
      abono: f.abono,
      ignorado: f.ignorado,
      sobregiro: f.sobregiro,
      enTraspaso: enTraspaso(f),
    }));
  }

  async crear(
    cargoId: string,
    abonoId: string,
  ): Promise<Result<{ id: string }, TraspasoYaConfirmadoError>> {
    try {
      const { id } = await this.prisma.traspaso.create({
        data: { cargoId, abonoId },
        select: { id: true },
      });
      return Result.ok({ id });
    } catch (error) {
      // Lost a race: another confirmation linked one of the rows first.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return Result.fail(new TraspasoYaConfirmadoError());
      }
      throw error;
    }
  }

  async deshacer(
    userId: string,
    traspasoId: string,
  ): Promise<Result<void, TraspasoNoEncontradoError>> {
    const { count } = await this.prisma.traspaso.deleteMany({
      where: { id: traspasoId, cargo: { account: { userId } } }, // STRUCTURAL isolation
    });
    return count === 0
      ? Result.fail(new TraspasoNoEncontradoError())
      : Result.ok(undefined);
  }

  async descartar(cargoId: string, abonoId: string): Promise<void> {
    await this.prisma.traspasoDescartado.createMany({
      data: [{ cargoId, abonoId }],
      skipDuplicates: true,
    });
  }
}
