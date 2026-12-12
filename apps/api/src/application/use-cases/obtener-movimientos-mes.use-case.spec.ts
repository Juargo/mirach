import type { Mocked } from 'vitest';
import { ObtenerMovimientosMesUseCase } from './obtener-movimientos-mes.use-case';
import {
  IMovimientosMesReader,
  MovimientoMesRow,
} from '../ports/movimientos-mes.port';
import { IUltimoPeriodoConDatosReader } from '../ports/ultimo-periodo-con-datos.port';
import { PeriodoInvalidoError } from '../../domain/errors/periodo-invalido.error';
import { Bucket } from '../../domain/value-objects/bucket';
import { PeriodoMes } from '../../domain/value-objects/periodo-mes';
import { perfilReaderConCorte } from '../../../test/support/perfil-presupuesto-reader.double';
import { DiaCorte } from '../../domain/value-objects/mes-financiero';
import { NoOpLogger, FakeLogger } from '../../../test/support/logger.double';

const makeRow = (
  overrides: Partial<MovimientoMesRow> = {},
): MovimientoMesRow => ({
  id: 'tx-001',
  fecha: new Date('2026-07-10T00:00:00.000Z'),
  descripcion: 'Compra supermercado',
  cargo: 50000n,
  abono: 0n,
  banco: 'BCI',
  tipoCuenta: 'Cuenta Corriente',
  numeroCuenta: '12345678',
  bucket: Bucket.Deseos,
  categoria: null,
  ...overrides,
  ignorado: false,
  sobregiro: false,
  traspaso: false,
});

describe('ObtenerMovimientosMesUseCase', () => {
  let readerMock: Mocked<IMovimientosMesReader>;
  let ultimoPeriodoReaderMock: Mocked<IUltimoPeriodoConDatosReader>;
  let useCase: ObtenerMovimientosMesUseCase;

  beforeEach(() => {
    readerMock = {
      findByPeriodo: vi.fn(),
    };
    // Default: usuario sin ninguna transacción (issue #747).
    ultimoPeriodoReaderMock = {
      ultimoPeriodoConDatos: vi.fn().mockResolvedValue(null),
    };
    useCase = new ObtenerMovimientosMesUseCase(
      readerMock,
      ultimoPeriodoReaderMock,
      new NoOpLogger(),
      perfilReaderConCorte(),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('invalid periodo string', () => {
    it('returns Result.fail(PeriodoInvalidoError) and never calls reader', async () => {
      const result = await useCase.execute({
        userId: 'user-1',
        periodo: '2026-13',
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(PeriodoInvalidoError);
      expect(readerMock.findByPeriodo).not.toHaveBeenCalled();
    });

    it('empty string periodo → Result.fail, reader NOT called', async () => {
      const result = await useCase.execute({ userId: 'user-1', periodo: '' });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(PeriodoInvalidoError);
      expect(readerMock.findByPeriodo).not.toHaveBeenCalled();
    });

    it('abc → Result.fail, reader NOT called', async () => {
      const result = await useCase.execute({
        userId: 'user-1',
        periodo: 'abc',
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(PeriodoInvalidoError);
      expect(readerMock.findByPeriodo).not.toHaveBeenCalled();
    });
  });

  describe('valid periodo string', () => {
    it('returns Result.ok with periodo echoed and rows passed through', async () => {
      const rows = [
        makeRow(),
        makeRow({ id: 'tx-002', cargo: 0n, abono: 100000n }),
      ];
      readerMock.findByPeriodo.mockResolvedValue(rows);

      const result = await useCase.execute({
        userId: 'user-1',
        periodo: '2026-07',
      });

      expect(result.isOk()).toBe(true);
      const data = result.getValue();
      expect(data.periodo).toBe('2026-07');
      expect(data.transacciones).toEqual(rows);
      expect(data.transacciones.length).toBe(2);
    });

    it('reader returns empty array → Result.ok with empty transacciones (not a failure — AC-04)', async () => {
      readerMock.findByPeriodo.mockResolvedValue([]);

      const result = await useCase.execute({
        userId: 'user-1',
        periodo: '2026-05',
      });

      expect(result.isOk()).toBe(true);
      const data = result.getValue();
      expect(data.transacciones).toEqual([]);
      expect(data.periodo).toBe('2026-05');
    });

    it('rows are passed through in reader order without re-sorting', async () => {
      const rows = [
        makeRow({ id: 'tx-z', fecha: new Date('2026-07-20T00:00:00.000Z') }),
        makeRow({ id: 'tx-a', fecha: new Date('2026-07-01T00:00:00.000Z') }),
      ];
      readerMock.findByPeriodo.mockResolvedValue(rows);

      const result = await useCase.execute({
        userId: 'user-1',
        periodo: '2026-07',
      });

      expect(result.isOk()).toBe(true);
      expect(result.getValue().transacciones[0].id).toBe('tx-z');
      expect(result.getValue().transacciones[1].id).toBe('tx-a');
    });

    it('calls reader with the correct userId and the resolved PeriodoMes', async () => {
      readerMock.findByPeriodo.mockResolvedValue([makeRow()]);

      await useCase.execute({ userId: 'user-42', periodo: '2026-07' });

      expect(readerMock.findByPeriodo).toHaveBeenCalledTimes(1);
      const [calledUserId, calledPeriodo] =
        readerMock.findByPeriodo.mock.calls[0];
      expect(calledUserId).toBe('user-42');
      expect(calledPeriodo.valor).toBe('2026-07');
    });
  });

  describe('absent periodo (undefined)', () => {
    it('usuario SIN datos → uses PeriodoMes.actual() and calls reader with current month (fallback, issue #747)', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-07-15T12:00:00.000Z'));

      readerMock.findByPeriodo.mockResolvedValue([makeRow()]);

      const result = await useCase.execute({
        userId: 'user-1',
        periodo: undefined,
      });

      expect(result.isOk()).toBe(true);
      expect(result.getValue().periodo).toBe('2026-07');
      expect(readerMock.findByPeriodo).toHaveBeenCalledTimes(1);
      const [, calledPeriodo] = readerMock.findByPeriodo.mock.calls[0];
      expect(calledPeriodo.valor).toBe('2026-07');
    });

    it('usuario CON datos → resuelve al último mes con datos, NO al mes actual (issue #747)', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-07-15T12:00:00.000Z'));

      ultimoPeriodoReaderMock.ultimoPeriodoConDatos.mockResolvedValue(
        PeriodoMes.crear('2026-01').getValue(),
      );
      readerMock.findByPeriodo.mockResolvedValue([makeRow()]);

      const result = await useCase.execute({
        userId: 'user-1',
        periodo: undefined,
      });

      expect(result.isOk()).toBe(true);
      expect(result.getValue().periodo).toBe('2026-01');
      const [, calledPeriodo] = readerMock.findByPeriodo.mock.calls[0];
      expect(calledPeriodo.valor).toBe('2026-01');
      expect(
        ultimoPeriodoReaderMock.ultimoPeriodoConDatos,
      ).toHaveBeenCalledWith('user-1', DiaCorte.CALENDARIO);
    });

    it('periodo EXPLÍCITO → se respeta tal cual, el reader de último período NUNCA se toca (issue #747)', async () => {
      ultimoPeriodoReaderMock.ultimoPeriodoConDatos.mockResolvedValue(
        PeriodoMes.crear('2026-01').getValue(),
      );
      readerMock.findByPeriodo.mockResolvedValue([makeRow()]);

      const result = await useCase.execute({
        userId: 'user-1',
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
      readerMock.findByPeriodo.mockResolvedValue([makeRow()]);
      const logger = new FakeLogger();
      const useCaseWithFakeLogger = new ObtenerMovimientosMesUseCase(
        readerMock,
        ultimoPeriodoReaderMock,
        logger,
        perfilReaderConCorte(),
      );

      await useCaseWithFakeLogger.execute({
        userId: 'user-1',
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

describe('ObtenerMovimientosMesUseCase — mes financiero (#111)', () => {
  it('el día de corte del perfil define el período, también el último con datos', async () => {
    const reader = { findByPeriodo: vi.fn().mockResolvedValue([]) };
    const ultimoPeriodoReader = {
      ultimoPeriodoConDatos: vi.fn().mockResolvedValue(null),
    };
    const uc = new ObtenerMovimientosMesUseCase(
      reader,
      ultimoPeriodoReader,
      new NoOpLogger(),
      perfilReaderConCorte(25),
    );

    await uc.execute({ userId: 'user-1', periodo: undefined });

    const [, diaCorte] =
      ultimoPeriodoReader.ultimoPeriodoConDatos.mock.calls[0];
    expect(diaCorte.valor).toBe(25);
    const periodo = reader.findByPeriodo.mock.calls[0][1];
    expect(periodo.diaCorte.valor).toBe(25);
  });
});
