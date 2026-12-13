import type { Mocked } from 'vitest';
import { ObtenerDetalleBucketUseCase } from './obtener-detalle-bucket.use-case';
import {
  IDetalleBucketReader,
  DetalleBucketRow,
} from '../ports/detalle-bucket.port';
import { IUltimoPeriodoConDatosReader } from '../ports/ultimo-periodo-con-datos.port';
import { Bucket } from '../../domain/value-objects/bucket';
import { PeriodoMes } from '../../domain/value-objects/periodo-mes';
import { BucketInvalidoError } from '../../domain/errors/bucket-invalido.error';
import { PeriodoInvalidoError } from '../../domain/errors/periodo-invalido.error';
import { perfilReaderConCorte } from '../../../test/support/perfil-presupuesto-reader.double';
import { DiaCorte } from '../../domain/value-objects/mes-financiero';
import { NoOpLogger, FakeLogger } from '../../../test/support/logger.double';

const makeRow = (
  overrides: Partial<DetalleBucketRow> = {},
): DetalleBucketRow => ({
  id: 'tx-001',
  fecha: new Date('2026-07-10T00:00:00.000Z'),
  descripcion: 'Compra supermercado',
  cargo: 50000n,
  abono: 0n,
  banco: 'BCI',
  tipoCuenta: 'Cuenta Corriente',
  numeroCuenta: '12345678',
  categoria: null,
  ...overrides,
  ignorado: false,
  sobregiro: false,
  traspaso: false,
});

describe('ObtenerDetalleBucketUseCase', () => {
  let readerMock: Mocked<IDetalleBucketReader>;
  let ultimoPeriodoReaderMock: Mocked<IUltimoPeriodoConDatosReader>;
  let useCase: ObtenerDetalleBucketUseCase;

  beforeEach(() => {
    readerMock = {
      findByPeriodoYBucket: vi.fn(),
    };
    // Default: usuario sin ninguna transacción (issue #747) — la mayoría de
    // estos specs fija un `periodo` EXPLÍCITO, así que este mock ni se toca.
    ultimoPeriodoReaderMock = {
      ultimoPeriodoConDatos: vi.fn().mockResolvedValue(null),
    };
    useCase = new ObtenerDetalleBucketUseCase(
      readerMock,
      ultimoPeriodoReaderMock,
      new NoOpLogger(),
      perfilReaderConCorte(),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('bucket inválido', () => {
    it('valor fuera del enum Bucket → Result.fail(BucketInvalidoError), reader NUNCA llamado', async () => {
      const result = await useCase.execute({
        userId: 'user-1',
        bucket: 'no-existe',
        periodo: '2026-07',
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(BucketInvalidoError);
      expect(readerMock.findByPeriodoYBucket).not.toHaveBeenCalled();
    });

    it('cadena vacía → Result.fail(BucketInvalidoError)', async () => {
      const result = await useCase.execute({
        userId: 'user-1',
        bucket: '',
        periodo: '2026-07',
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(BucketInvalidoError);
    });
  });

  describe('periodo inválido', () => {
    it('bucket válido + periodo inválido → Result.fail(PeriodoInvalidoError), reader NUNCA llamado', async () => {
      const result = await useCase.execute({
        userId: 'user-1',
        bucket: Bucket.Necesidades,
        periodo: '2026-13',
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(PeriodoInvalidoError);
      expect(readerMock.findByPeriodoYBucket).not.toHaveBeenCalled();
    });
  });

  describe('bucket + periodo válidos', () => {
    it('retorna Result.ok con periodo, bucket y transacciones pasadas del reader', async () => {
      const rows = [makeRow(), makeRow({ id: 'tx-002' })];
      readerMock.findByPeriodoYBucket.mockResolvedValue(rows);

      const result = await useCase.execute({
        userId: 'user-1',
        bucket: Bucket.Necesidades,
        periodo: '2026-07',
      });

      expect(result.isOk()).toBe(true);
      const data = result.getValue();
      expect(data.periodo).toBe('2026-07');
      expect(data.bucket).toBe(Bucket.Necesidades);
      expect(data.transacciones).toEqual(rows);
    });

    it('resultado vacío es Result.ok (no un error)', async () => {
      readerMock.findByPeriodoYBucket.mockResolvedValue([]);

      const result = await useCase.execute({
        userId: 'user-1',
        bucket: Bucket.Deseos,
        periodo: '2026-07',
      });

      expect(result.isOk()).toBe(true);
      expect(result.getValue().transacciones).toEqual([]);
    });

    it('llama al reader con el userId, PeriodoMes resuelto y el Bucket correctos', async () => {
      readerMock.findByPeriodoYBucket.mockResolvedValue([makeRow()]);

      await useCase.execute({
        userId: 'user-42',
        bucket: Bucket.Ahorro,
        periodo: '2026-07',
      });

      expect(readerMock.findByPeriodoYBucket).toHaveBeenCalledTimes(1);
      const [calledUserId, calledPeriodo, calledBucket] =
        readerMock.findByPeriodoYBucket.mock.calls[0];
      expect(calledUserId).toBe('user-42');
      expect(calledPeriodo.valor).toBe('2026-07');
      expect(calledBucket).toBe(Bucket.Ahorro);
    });
  });

  describe('periodo ausente (undefined)', () => {
    it('usuario SIN datos → usa PeriodoMes.actual() y llama al reader con el mes actual (fallback, issue #747)', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-07-15T12:00:00.000Z'));

      readerMock.findByPeriodoYBucket.mockResolvedValue([makeRow()]);

      const result = await useCase.execute({
        userId: 'user-1',
        bucket: Bucket.Necesidades,
        periodo: undefined,
      });

      expect(result.isOk()).toBe(true);
      expect(result.getValue().periodo).toBe('2026-07');
      const [, calledPeriodo] = readerMock.findByPeriodoYBucket.mock.calls[0];
      expect(calledPeriodo.valor).toBe('2026-07');
    });

    it('usuario CON datos → resuelve al último mes con datos, NO al mes actual (issue #747)', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-07-15T12:00:00.000Z'));

      ultimoPeriodoReaderMock.ultimoPeriodoConDatos.mockResolvedValue(
        PeriodoMes.crear('2026-02').getValue(),
      );
      readerMock.findByPeriodoYBucket.mockResolvedValue([makeRow()]);

      const result = await useCase.execute({
        userId: 'user-1',
        bucket: Bucket.Necesidades,
        periodo: undefined,
      });

      expect(result.isOk()).toBe(true);
      expect(result.getValue().periodo).toBe('2026-02');
      const [, calledPeriodo] = readerMock.findByPeriodoYBucket.mock.calls[0];
      expect(calledPeriodo.valor).toBe('2026-02');
      expect(
        ultimoPeriodoReaderMock.ultimoPeriodoConDatos,
      ).toHaveBeenCalledWith('user-1', DiaCorte.CALENDARIO);
    });

    it('periodo EXPLÍCITO → se respeta tal cual, el reader de último período NUNCA se toca (issue #747)', async () => {
      ultimoPeriodoReaderMock.ultimoPeriodoConDatos.mockResolvedValue(
        PeriodoMes.crear('2026-02').getValue(),
      );
      readerMock.findByPeriodoYBucket.mockResolvedValue([makeRow()]);

      const result = await useCase.execute({
        userId: 'user-1',
        bucket: Bucket.Necesidades,
        periodo: '2026-07',
      });

      expect(result.isOk()).toBe(true);
      expect(result.getValue().periodo).toBe('2026-07');
      expect(
        ultimoPeriodoReaderMock.ultimoPeriodoConDatos,
      ).not.toHaveBeenCalled();
    });
  });

  describe('debug logging (ADR-033 slice C — redaction contract, ADR-013)', () => {
    it('NUNCA incluye montos, descripción ni numeroCuenta en los contexts logueados', async () => {
      readerMock.findByPeriodoYBucket.mockResolvedValue([makeRow()]);
      const logger = new FakeLogger();
      const useCaseWithFakeLogger = new ObtenerDetalleBucketUseCase(
        readerMock,
        ultimoPeriodoReaderMock,
        logger,
        perfilReaderConCorte(),
      );

      await useCaseWithFakeLogger.execute({
        userId: 'user-1',
        bucket: Bucket.Necesidades,
        periodo: '2026-07',
      });

      const debugCalls = logger.calls.filter((c) => c.level === 'debug');
      expect(debugCalls.length).toBeGreaterThan(0);

      const serializedContexts = JSON.stringify(
        debugCalls.map((c) => c.context),
      );
      expect(serializedContexts).not.toContain('50000');
      expect(serializedContexts).not.toContain('Compra supermercado');
      expect(serializedContexts).not.toContain('12345678');
      expect(serializedContexts).not.toContain('@');
    });
  });
});

describe('ObtenerDetalleBucketUseCase — mes financiero (#111)', () => {
  it('el día de corte del perfil define el período que llega al reader', async () => {
    const reader = { findByPeriodoYBucket: vi.fn().mockResolvedValue([]) };
    const uc = new ObtenerDetalleBucketUseCase(
      reader,
      { ultimoPeriodoConDatos: vi.fn().mockResolvedValue(null) },
      new NoOpLogger(),
      perfilReaderConCorte(25),
    );

    await uc.execute({
      userId: 'user-1',
      bucket: Bucket.Necesidades,
      periodo: '2026-10',
    });

    const periodo = reader.findByPeriodoYBucket.mock.calls[0][1];
    expect(periodo.diaCorte.valor).toBe(25);
    expect(periodo.fechaInicio).toBe('2026-10-25');
  });
});
