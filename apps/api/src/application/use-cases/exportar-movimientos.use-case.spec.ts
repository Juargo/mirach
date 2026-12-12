import { describe, expect, it, vi } from 'vitest';
import { ExportarMovimientosUseCase } from './exportar-movimientos.use-case';
import type { IExportarMovimientosReader } from '../ports/exportar-movimientos.port';
import type { ILogger } from '../ports/logger.port';
import type { MovimientoMesRow } from '../ports/movimientos-mes.port';
import { Bucket } from '../../domain/value-objects/bucket';

const FILA: MovimientoMesRow = {
  id: 'tx-1',
  fecha: new Date('2026-03-05T00:00:00.000Z'),
  descripcion: 'Supermercado Lider',
  cargo: 45990n,
  abono: 0n,
  banco: 'Banco de Chile',
  tipoCuenta: 'Cuenta Corriente',
  numeroCuenta: '00-123-45678-90',
  bucket: Bucket.Necesidades,
  categoria: null,
  ignorado: false,
  sobregiro: false,
  traspaso: false,
};

function logger(): ILogger {
  return {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
}

describe('ExportarMovimientosUseCase (PRI-04)', () => {
  it('returns every movement the reader gives for the user', async () => {
    const reader: IExportarMovimientosReader = {
      findTodos: vi.fn().mockResolvedValue([FILA]),
    };
    const result = await new ExportarMovimientosUseCase(
      reader,
      logger(),
    ).execute({
      userId: 'user-a',
    });

    expect(result.isOk()).toBe(true);
    expect(result.getValue()).toEqual([FILA]);
    expect(reader.findTodos).toHaveBeenCalledWith('user-a');
  });

  it('logs only the user and the row count, never movement data', async () => {
    const log = logger();
    const reader: IExportarMovimientosReader = {
      findTodos: vi.fn().mockResolvedValue([FILA]),
    };
    await new ExportarMovimientosUseCase(reader, log).execute({
      userId: 'user-a',
    });

    expect(log.info).toHaveBeenCalledWith('exportar-movimientos: export', {
      userId: 'user-a',
      filas: 1,
    });
    expect(JSON.stringify(vi.mocked(log.info).mock.calls)).not.toContain(
      'Lider',
    );
  });
});
