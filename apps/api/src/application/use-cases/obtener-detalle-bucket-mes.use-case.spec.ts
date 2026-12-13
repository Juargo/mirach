import { ObtenerDetalleBucketMesUseCase } from './obtener-detalle-bucket-mes.use-case';
import {
  IDetalleBucketReader,
  DetalleBucketRow,
} from '../ports/detalle-bucket.port';
import { IResumenMesReader, BucketSumRow } from '../ports/resumen-mes.port';
import { IUltimoPeriodoConDatosReader } from '../ports/ultimo-periodo-con-datos.port';
import { ILogger } from '../ports/logger.port';
import { Bucket } from '../../domain/value-objects/bucket';
import { PeriodoMes } from '../../domain/value-objects/periodo-mes';
import { BucketInvalidoError } from '../../domain/errors/bucket-invalido.error';
import { PeriodoInvalidoError } from '../../domain/errors/periodo-invalido.error';
import { porcentajeBasisPoints } from '../../domain/value-objects/resumen-mes';
import { DiaCorte } from '../../domain/value-objects/mes-financiero';
import { perfilReaderConCorte } from '../../../test/support/perfil-presupuesto-reader.double';
import { NoOpLogger, FakeLogger } from '../../../test/support/logger.double';
import { IPerfilPresupuestoReader } from '../ports/perfil-presupuesto.port';
import { PerfilPresupuesto } from '../../domain/value-objects/perfil-presupuesto';

/** Budget profile reader for tests: every user has the 50/30/20 default (#110). */
const perfilPorDefecto: IPerfilPresupuestoReader = {
  obtener: () => Promise.resolve(PerfilPresupuesto.porDefecto()),
};

// ──────────────────────────────────────────────────────────────────────────────
// US-051 PR1: Unit tests — ObtenerDetalleBucketMesUseCase (mocked readers).
// 12 cases per tasks.md 1.3 (11 ledger + W-2). No DB, no infrastructure
// imports. Mirrors obtener-semaforo-detalle.use-case.spec.ts patterns.
// ──────────────────────────────────────────────────────────────────────────────

const NOMBRE_SIN_CATEGORIA = 'Sin categoría';

const makeRow = (
  overrides: Partial<DetalleBucketRow> = {},
): DetalleBucketRow => ({
  id: 'tx-001',
  fecha: new Date('2026-07-03T00:00:00.000Z'),
  descripcion: 'Compra supermercado',
  cargo: 50000n,
  abono: 0n,
  banco: 'BCI',
  tipoCuenta: 'Cuenta Corriente',
  numeroCuenta: '12345678',
  categoria: null,
  ignorado: false,
  sobregiro: false,
  traspaso: false,
  ...overrides,
});

/** Fila del resumen del mes para el bucket Ingreso (base del % vs meta, D-02). */
const incomeRow = (totalAbono: bigint): BucketSumRow => ({
  bucket: Bucket.Ingreso,
  totalCargo: 0n,
  totalAbono,
  cantidadCargos: 0,
});

function makeReaders(
  rows: DetalleBucketRow[],
  resumenRows: BucketSumRow[],
  ultimoPeriodo: PeriodoMes | null = null,
) {
  return {
    reader: {
      findByPeriodoYBucket: vi.fn().mockResolvedValue(rows),
    } satisfies IDetalleBucketReader,
    resumenReader: {
      sumarPorBucket: vi.fn().mockResolvedValue(resumenRows),
    } satisfies IResumenMesReader,
    // Default: usuario sin ninguna transacción (issue #747) — la mayoría de
    // estos specs fija un `periodo` EXPLÍCITO, así que este reader ni se toca.
    ultimoPeriodoReader: {
      ultimoPeriodoConDatos: vi.fn().mockResolvedValue(ultimoPeriodo),
    } satisfies IUltimoPeriodoConDatosReader,
  };
}

function makeUseCase(
  readers: ReturnType<typeof makeReaders>,
  logger: ILogger = new NoOpLogger(),
): ObtenerDetalleBucketMesUseCase {
  return new ObtenerDetalleBucketMesUseCase(
    readers.reader,
    readers.resumenReader,
    readers.ultimoPeriodoReader,
    logger,
    perfilPorDefecto,
  );
}

describe('ObtenerDetalleBucketMesUseCase', () => {
  describe('bucket allowlist (D-08)', () => {
    it.each([
      [Bucket.Necesidades, 5000n],
      [Bucket.Deseos, 3000n],
      [Bucket.Ahorro, 2000n],
    ])(
      'acepta %s y expone la meta del perfil por defecto (%s)',
      async (bucket, metaBp) => {
        const readers = makeReaders([], []);
        const uc = makeUseCase(readers);

        const result = await uc.execute({
          userId: 'user-a',
          bucket,
          periodo: '2026-07',
        });

        expect(result.isOk()).toBe(true);
        expect(result.getValue().bucket).toBe(bucket);
        expect(result.getValue().metaBp).toBe(metaBp);
      },
    );

    it('Ingreso → Result.fail(BucketInvalidoError), ningún reader llamado (US-052 fuera de alcance)', async () => {
      const readers = makeReaders([], []);
      const uc = makeUseCase(readers);

      const result = await uc.execute({
        userId: 'user-a',
        bucket: Bucket.Ingreso,
        periodo: '2026-07',
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(BucketInvalidoError);
      expect(readers.reader.findByPeriodoYBucket).not.toHaveBeenCalled();
      expect(readers.resumenReader.sumarPorBucket).not.toHaveBeenCalled();
    });

    it('bucket desconocido → Result.fail(BucketInvalidoError), ningún reader llamado', async () => {
      const readers = makeReaders([], []);
      const uc = makeUseCase(readers);

      const result = await uc.execute({
        userId: 'user-a',
        bucket: 'no-existe',
        periodo: '2026-07',
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(BucketInvalidoError);
      expect(readers.reader.findByPeriodoYBucket).not.toHaveBeenCalled();
      expect(readers.resumenReader.sumarPorBucket).not.toHaveBeenCalled();
    });

    // issue #778 tramo 5b PR5: Bucket.SinCategoria was removed from the
    // domain — the literal string is now just another unrecognized bucket,
    // same 400 as any other invalid value (GET /api/buckets/SinCategoria).
    it('"SinCategoria" (retirado, issue #778 tramo 5b) → Result.fail(BucketInvalidoError), ningún reader llamado', async () => {
      const readers = makeReaders([], []);
      const uc = makeUseCase(readers);

      const result = await uc.execute({
        userId: 'user-a',
        bucket: 'SinCategoria',
        periodo: '2026-07',
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(BucketInvalidoError);
      expect(readers.reader.findByPeriodoYBucket).not.toHaveBeenCalled();
      expect(readers.resumenReader.sumarPorBucket).not.toHaveBeenCalled();
    });
  });

  describe('periodo resolution (MBD-04)', () => {
    it('periodo ausente + usuario SIN datos → PeriodoMes.actual() (fallback mes UTC actual, issue #747)', async () => {
      const now = new Date();
      const expectedPeriodo = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
      const readers = makeReaders([], []);
      const uc = makeUseCase(readers);

      const result = await uc.execute({
        userId: 'user-a',
        bucket: Bucket.Necesidades,
        periodo: undefined,
      });

      expect(result.isOk()).toBe(true);
      expect(result.getValue().periodo).toBe(expectedPeriodo);
    });

    it('periodo ausente + usuario CON datos → resuelve al último mes con datos, NO al mes actual (issue #747)', async () => {
      const readers = makeReaders(
        [],
        [],
        PeriodoMes.crear('2026-06').getValue(),
      );
      const uc = makeUseCase(readers);

      const result = await uc.execute({
        userId: 'user-a',
        bucket: Bucket.Necesidades,
        periodo: undefined,
      });

      expect(result.isOk()).toBe(true);
      expect(result.getValue().periodo).toBe('2026-06');
      expect(
        readers.ultimoPeriodoReader.ultimoPeriodoConDatos,
      ).toHaveBeenCalledWith('user-a', DiaCorte.CALENDARIO);
      const periodoRows = vi.mocked(readers.reader.findByPeriodoYBucket).mock
        .calls[0][1];
      const periodoResumen = vi.mocked(readers.resumenReader.sumarPorBucket)
        .mock.calls[0][1];
      expect(periodoRows.valor).toBe('2026-06');
      expect(periodoResumen.valor).toBe('2026-06');
    });

    it('periodo EXPLÍCITO → se respeta tal cual, el reader de último período NUNCA se toca (issue #747)', async () => {
      const readers = makeReaders(
        [],
        [],
        PeriodoMes.crear('2026-06').getValue(),
      );
      const uc = makeUseCase(readers);

      const result = await uc.execute({
        userId: 'user-a',
        bucket: Bucket.Necesidades,
        periodo: '2026-07',
      });

      expect(result.isOk()).toBe(true);
      expect(result.getValue().periodo).toBe('2026-07');
      expect(
        readers.ultimoPeriodoReader.ultimoPeriodoConDatos,
      ).not.toHaveBeenCalled();
    });

    it('periodo inválido → Result.fail(PeriodoInvalidoError), ningún reader llamado', async () => {
      const readers = makeReaders([], []);
      const uc = makeUseCase(readers);

      const result = await uc.execute({
        userId: 'user-a',
        bucket: Bucket.Necesidades,
        periodo: '2026-13',
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(PeriodoInvalidoError);
      expect(readers.reader.findByPeriodoYBucket).not.toHaveBeenCalled();
      expect(readers.resumenReader.sumarPorBucket).not.toHaveBeenCalled();
    });

    it('periodo válido → fluye resuelto como PeriodoMes a AMBOS readers', async () => {
      const readers = makeReaders([], []);
      const uc = makeUseCase(readers);

      await uc.execute({
        userId: 'user-a',
        bucket: Bucket.Necesidades,
        periodo: '2026-07',
      });

      expect(readers.reader.findByPeriodoYBucket).toHaveBeenCalledTimes(1);
      expect(readers.resumenReader.sumarPorBucket).toHaveBeenCalledTimes(1);
      const periodoRows = vi.mocked(readers.reader.findByPeriodoYBucket).mock
        .calls[0][1];
      const periodoResumen = vi.mocked(readers.resumenReader.sumarPorBucket)
        .mock.calls[0][1];
      expect(periodoRows.valor).toBe('2026-07');
      expect(periodoResumen.valor).toBe('2026-07');
    });
  });

  describe('userId isolation (RNF-SEC-006)', () => {
    it('userId fluye verbatim a AMBOS readers', async () => {
      const readers = makeReaders([], []);
      const uc = makeUseCase(readers);

      await uc.execute({
        userId: 'user-xyz-789',
        bucket: Bucket.Ahorro,
        periodo: '2026-07',
      });

      const userIdRows = vi.mocked(readers.reader.findByPeriodoYBucket).mock
        .calls[0][0];
      const userIdResumen = vi.mocked(readers.resumenReader.sumarPorBucket).mock
        .calls[0][0];
      expect(userIdRows).toBe('user-xyz-789');
      expect(userIdResumen).toBe('user-xyz-789');
    });
  });

  describe('header assembly (MBD-01)', () => {
    it('mes vacío con ingresos → Result.ok: total 0n, 0 transacciones, 0 categorías, grupos []', async () => {
      const readers = makeReaders([], [incomeRow(1500000n)]);
      const uc = makeUseCase(readers);

      const result = await uc.execute({
        userId: 'user-a',
        bucket: Bucket.Necesidades,
        periodo: '2026-07',
      });

      expect(result.isOk()).toBe(true);
      const header = result.getValue();
      expect(header.total).toBe(0n);
      expect(header.totalTransacciones).toBe(0);
      expect(header.totalCategorias).toBe(0);
      expect(header.grupos).toEqual([]);
      expect(header.porcentajeBp).toBe(0n);
      expect(header.metaBp).toBe(5000n);
    });

    it('mes sin ingresos, bucket real → porcentajeBp null, metaBp presente (base 0 → sin %)', async () => {
      const readers = makeReaders(
        [
          makeRow({
            id: 'tx-1',
            cargo: 50000n,
            categoria: { id: 'cat-comida', nombre: 'Comida', icono: null },
          }),
        ],
        [],
      );
      const uc = makeUseCase(readers);

      const result = await uc.execute({
        userId: 'user-a',
        bucket: Bucket.Necesidades,
        periodo: '2026-07',
      });

      expect(result.isOk()).toBe(true);
      const header = result.getValue();
      expect(header.total).toBe(50000n);
      expect(header.totalTransacciones).toBe(1);
      expect(header.porcentajeBp).toBeNull();
      expect(header.metaBp).toBe(5000n);
    });

    // issue #778 tramo 5b PR5: querying the retired Bucket.SinCategoria is
    // now covered by the "bucket allowlist" rejection tests above (400).
    // The "Sin categoría" synthetic group (categoriaId null rows WITHIN a
    // real bucket) is a distinct, surviving concept — covered below by the
    // W-2 test against Bucket.Necesidades.
    it('categoria: null rows dentro de un bucket real agrupan como "Sin categoría" (grupo sintético)', async () => {
      const readers = makeReaders(
        [
          makeRow({ id: 'tx-1', cargo: 40000n, categoria: null }),
          makeRow({ id: 'tx-2', cargo: 60000n, categoria: null }),
        ],
        [incomeRow(1500000n)],
      );
      const uc = makeUseCase(readers);

      const result = await uc.execute({
        userId: 'user-a',
        bucket: Bucket.Necesidades,
        periodo: '2026-07',
      });

      expect(result.isOk()).toBe(true);
      const header = result.getValue();
      expect(header.total).toBe(100000n);
      expect(header.totalCategorias).toBe(1);
      expect(header.grupos[0].categoriaId).toBeNull();
      expect(header.grupos[0].nombre).toBe(NOMBRE_SIN_CATEGORIA);
    });
  });

  describe('W-2 gate: mes lleno, header contra la meta (MBD-01 + MBD-05)', () => {
    it('total 250000 con ingresos 1 500 000 → porcentajeBp 1667 (no 1666), === porcentajeBasisPoints(total, ingreso)', async () => {
      // Ingreso base explícito en los datos de prueba: 1 500 000 CLP.
      const readers = makeReaders(
        [
          makeRow({
            id: 'tx-1',
            cargo: 50000n,
            categoria: { id: 'cat-comida', nombre: 'Comida', icono: null },
          }),
          makeRow({
            id: 'tx-2',
            cargo: 60000n,
            categoria: { id: 'cat-comida', nombre: 'Comida', icono: null },
          }),
          makeRow({
            id: 'tx-3',
            cargo: 40000n,
            categoria: { id: 'cat-comida', nombre: 'Comida', icono: null },
          }),
          makeRow({ id: 'tx-4', cargo: 40000n, categoria: null }),
          makeRow({ id: 'tx-5', cargo: 60000n, categoria: null }),
        ],
        [incomeRow(1500000n)],
      );
      const uc = makeUseCase(readers);

      const result = await uc.execute({
        userId: 'user-a',
        bucket: Bucket.Necesidades,
        periodo: '2026-07',
      });

      expect(result.isOk()).toBe(true);
      const header = result.getValue();
      expect(header.total).toBe(250000n);
      expect(header.totalTransacciones).toBe(5);
      expect(header.totalCategorias).toBe(2);
      expect(header.metaBp).toBe(5000n);
      // 250000 / 1500000 = 166.666… % → 1666.666… bp → round-half-up → 1667.
      expect(header.porcentajeBp).toBe(1667n);
      // W-2: single-shot contra el helper compartido (D-04) — nunca 1666.
      expect(header.porcentajeBp).toBe(
        porcentajeBasisPoints(250000n, 1500000n),
      );
      // Los grupos llevan subtotales y conteos correctos (wiring del servicio).
      expect(header.grupos.map((g) => g.nombre)).toEqual([
        'Comida',
        NOMBRE_SIN_CATEGORIA,
      ]);
      expect(header.grupos[0].subtotal).toBe(150000n);
      expect(header.grupos[0].conteo).toBe(3);
      expect(header.grupos[1].subtotal).toBe(100000n);
      expect(header.grupos[1].conteo).toBe(2);

      // Gate PR1 (MBD-08/ADR-015): el BORDE del use case expone SOLO la
      // proyección recortada {id, fecha, descripcion, origen, monto} — la
      // PII de CUENTA del row (tipoCuenta/numeroCuenta) no sobrevive a la
      // frontera. `origen` SÍ lleva el nombre de banco verbatim (D-02,
      // correccion-movimientos-manuales) — es la señal esManual, no PII.
      expect(header.grupos[0].transacciones[0]).toEqual({
        id: 'tx-1',
        fecha: new Date('2026-07-03T00:00:00.000Z'),
        descripcion: 'Compra supermercado',
        origen: 'BCI',
        monto: 50000n,
        ignorado: false,
        traspaso: false,
      });
      const serializedGrupos = JSON.stringify(header.grupos, (_clave, valor) =>
        typeof valor === 'bigint' ? valor.toString() : valor,
      );
      expect(serializedGrupos).not.toContain('tipoCuenta');
      expect(serializedGrupos).not.toContain('numeroCuenta');
      expect(serializedGrupos).not.toContain('Cuenta Corriente');
      expect(serializedGrupos).not.toContain('12345678');
    });
  });

  describe('debug logging (ADR-013/033 — redaction contract)', () => {
    it('logger.debug recibe solo conteos — nunca montos del fixture', async () => {
      const readers = makeReaders(
        [
          makeRow({ id: 'tx-1', cargo: 50000n }),
          makeRow({ id: 'tx-2', cargo: 40000n }),
        ],
        [incomeRow(1500000n)],
      );
      const logger = new FakeLogger();
      const uc = makeUseCase(readers, logger);

      await uc.execute({
        userId: 'user-a',
        bucket: Bucket.Necesidades,
        periodo: '2026-07',
      });

      const debugCalls = logger.calls.filter((c) => c.level === 'debug');
      expect(debugCalls.length).toBeGreaterThan(0);

      const serializedContexts = JSON.stringify(
        debugCalls.map((c) => c.context),
      );
      // Montos del fixture (cargos + ingreso base) jamás logueados — solo conteos.
      expect(serializedContexts).not.toContain('50000');
      expect(serializedContexts).not.toContain('40000');
      expect(serializedContexts).not.toContain('1500000');
      expect(serializedContexts).not.toContain('Compra supermercado');
      expect(serializedContexts).not.toContain('12345678');
    });
  });
});

describe('ObtenerDetalleBucketMesUseCase — refunds (rule 5)', () => {
  it('a refund subtracts from the header total', async () => {
    const readers = makeReaders(
      [
        makeRow({ id: 'tx-compra', cargo: 100000n }),
        makeRow({ id: 'tx-devolucion', cargo: 0n, abono: 30000n }),
      ],
      [incomeRow(1000000n)],
    );

    const result = await makeUseCase(readers).execute({
      userId: 'user-a',
      bucket: Bucket.Deseos,
      periodo: '2026-07',
    });

    expect(result.getValue().total).toBe(70000n);
  });

  it('the header total never goes below 0 while the category stays negative', async () => {
    const categoria = { id: 'cat-ropa', nombre: 'Ropa', icono: null };
    const readers = makeReaders(
      [
        makeRow({ id: 'tx-compra', cargo: 10000n, categoria }),
        makeRow({ id: 'tx-devolucion', cargo: 0n, abono: 45000n, categoria }),
      ],
      [incomeRow(1000000n)],
    );

    const result = await makeUseCase(readers).execute({
      userId: 'user-a',
      bucket: Bucket.Deseos,
      periodo: '2026-07',
    });

    const header = result.getValue();
    expect(header.total).toBe(0n);
    expect(header.porcentajeBp).toBe(0n);
    expect(header.grupos[0].subtotal).toBe(-35000n);
  });
});

describe('ObtenerDetalleBucketMesUseCase — budget profile goals (#110)', () => {
  it("metaBp comes from the requesting user's profile", async () => {
    const obtener = vi
      .fn()
      .mockResolvedValue(PerfilPresupuesto.predefinido('80_10_10'));
    const readers = makeReaders([], [incomeRow(1_000_000n)]);
    const uc = new ObtenerDetalleBucketMesUseCase(
      readers.reader,
      readers.resumenReader,
      readers.ultimoPeriodoReader,
      new NoOpLogger(),
      { obtener },
    );

    const result = await uc.execute({
      userId: 'user-a',
      bucket: Bucket.Necesidades,
      periodo: '2026-07',
    });

    expect(obtener).toHaveBeenCalledWith('user-a');
    expect(result.getValue().metaBp).toBe(8000n);
  });
});

describe('ObtenerDetalleBucketMesUseCase — mes financiero (#111)', () => {
  it('el día de corte del perfil llega a ambos readers y a las fechas del resultado', async () => {
    const readers = makeReaders([], []);
    const uc = new ObtenerDetalleBucketMesUseCase(
      readers.reader,
      readers.resumenReader,
      readers.ultimoPeriodoReader,
      new NoOpLogger(),
      perfilReaderConCorte(25),
    );

    const result = await uc.execute({
      userId: 'user-a',
      bucket: Bucket.Necesidades,
      periodo: '2026-10',
    });

    const periodoRows = vi.mocked(readers.reader.findByPeriodoYBucket).mock
      .calls[0][1];
    const periodoResumen = vi.mocked(readers.resumenReader.sumarPorBucket).mock
      .calls[0][1];
    expect(periodoRows.diaCorte.valor).toBe(25);
    expect(periodoResumen.diaCorte.valor).toBe(25);
    expect(result.getValue().fechaInicio).toBe('2026-10-25');
    expect(result.getValue().fechaFin).toBe('2026-11-24');
  });
});

describe('ObtenerDetalleBucketMesUseCase — declared income (#111, rule 1, VIS-10)', () => {
  const necesidad = makeRow({ cargo: 500_000n });

  function useCaseConIngreso(ingresoDeclarado: bigint | null) {
    const readers = makeReaders([necesidad], [incomeRow(1_000_000n)]);
    return new ObtenerDetalleBucketMesUseCase(
      readers.reader,
      readers.resumenReader,
      readers.ultimoPeriodoReader,
      new NoOpLogger(),
      perfilReaderConCorte(1, ingresoDeclarado),
    );
  }

  it('the header percentage uses the declared income and says so', async () => {
    const header = (
      await useCaseConIngreso(2_000_000n).execute({
        userId: 'user-a',
        bucket: Bucket.Necesidades,
        periodo: '2026-07',
      })
    ).getValue();

    expect(header.porcentajeBp).toBe(2500n);
    expect(header.fuenteIngreso).toBe('declarado');
  });

  it('without a declared income it uses the detected sum (previous behavior)', async () => {
    const header = (
      await useCaseConIngreso(null).execute({
        userId: 'user-a',
        bucket: Bucket.Necesidades,
        periodo: '2026-07',
      })
    ).getValue();

    expect(header.porcentajeBp).toBe(5000n);
    expect(header.fuenteIngreso).toBe('detectado');
  });
});

describe('ObtenerDetalleBucketMesUseCase — ignored movements (MOV-04)', () => {
  it('leaves an ignored movement out of the header total and percentage, but lists it', async () => {
    const readers = makeReaders(
      [
        makeRow({ id: 'tx-a', cargo: 100000n }),
        makeRow({ id: 'tx-b', cargo: 400000n, ignorado: true }),
      ],
      [incomeRow(1000000n)],
    );
    const uc = makeUseCase(readers);

    const result = await uc.execute({
      userId: 'user-a',
      bucket: Bucket.Necesidades,
      periodo: '2026-07',
    });

    const detalle = result.getValue();
    expect(detalle.total).toBe(100000n);
    // 100.000 of 1.000.000 = 10,00 % = 1000 bp; with the ignored row it would be 5000.
    expect(detalle.porcentajeBp).toBe(1000n);
    expect(detalle.totalTransacciones).toBe(2);
    const ignorada = detalle.grupos
      .flatMap((g) => g.transacciones)
      .find((t) => t.id === 'tx-b');
    expect(ignorada?.ignorado).toBe(true);
  });
});

describe('ObtenerDetalleBucketMesUseCase — own transfers (rule 4)', () => {
  it('leaves a transfer out of the header total and the percentage', async () => {
    const readers = makeReaders(
      [
        makeRow({ id: 'tx-compra', cargo: 100000n }),
        makeRow({ id: 'tx-traspaso', cargo: 400000n, traspaso: true }),
      ],
      [incomeRow(1000000n)],
    );

    const result = await makeUseCase(readers).execute({
      userId: 'user-a',
      bucket: Bucket.Deseos,
      periodo: '2026-07',
    });

    const header = result.getValue();
    expect(header.total).toBe(100000n);
    expect(header.grupos[0].subtotal).toBe(100000n);
    expect(header.totalTransacciones).toBe(2);
  });
});
