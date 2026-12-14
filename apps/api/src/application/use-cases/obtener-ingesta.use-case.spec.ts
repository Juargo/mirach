import { ObtenerIngestaUseCase } from './obtener-ingesta.use-case';
import { IngestaNoEncontradaError } from '../../domain/errors/ingesta-no-encontrada.error';
import { Bucket } from '../../domain/value-objects/bucket';
import type { IngestaResumen } from '../ports/listar-ingestas.port';
import type { MovimientoMesRow } from '../ports/movimientos-mes.port';
import { NoOpLogger } from '../../../test/support/logger.double';

// ──────────────────────────────────────────────────────────────────────────────
// Unit tests — ObtenerIngestaUseCase (#143, screen 46). Mocked ports.
// ──────────────────────────────────────────────────────────────────────────────

const PROCESADA: IngestaResumen = {
  id: 'ing-1',
  banco: 'BCI',
  nombreArchivo: 'cartola.xlsx',
  estado: 'PROCESADA',
  motivoFallo: null,
  fecha: new Date('2026-12-01T10:00:00.000Z'),
  totalTransacciones: 3,
};

function mov(
  id: string,
  fecha: string,
  cargo: bigint,
  abono: bigint,
): MovimientoMesRow {
  return {
    id,
    fecha: new Date(fecha),
    descripcion: `mov ${id}`,
    cargo,
    abono,
    banco: 'BCI',
    tipoCuenta: 'Cuenta Corriente',
    numeroCuenta: '123',
    bucket: Bucket.Necesidades,
    categoria: null,
    ignorado: false,
    sobregiro: false,
    traspaso: false,
  };
}

function armar(
  ingesta: IngestaResumen | null,
  movimientos: MovimientoMesRow[],
) {
  const ingestas = { buscarPorId: vi.fn().mockResolvedValue(ingesta) };
  const movs = { findPorIngesta: vi.fn().mockResolvedValue(movimientos) };
  const uc = new ObtenerIngestaUseCase(ingestas, movs, new NoOpLogger());
  return { uc, ingestas, movs };
}

describe('ObtenerIngestaUseCase', () => {
  it('returns the import, its movements and a summary of the period and the exact totals', async () => {
    const movimientos = [
      mov('a', '2026-11-03T00:00:00.000Z', 15_990n, 0n),
      mov('b', '2026-11-10T00:00:00.000Z', 0n, 1_250_000n),
      mov('c', '2026-11-28T00:00:00.000Z', 9_007_199_254_740_993n, 0n),
    ];
    const { uc, ingestas, movs } = armar(PROCESADA, movimientos);

    const result = await uc.execute({ userId: 'user-1', ingestaId: 'ing-1' });

    expect(ingestas.buscarPorId).toHaveBeenCalledWith('user-1', 'ing-1');
    expect(movs.findPorIngesta).toHaveBeenCalledWith('user-1', 'ing-1');
    const detalle = result.getValue();
    expect(detalle.ingesta).toBe(PROCESADA);
    expect(detalle.transacciones).toBe(movimientos);
    expect(detalle.resumen).toEqual({
      desde: new Date('2026-11-03T00:00:00.000Z'),
      hasta: new Date('2026-11-28T00:00:00.000Z'),
      totalCargos: 9_007_199_254_756_983n,
      totalAbonos: 1_250_000n,
    });
  });

  it('an unknown import, or one of another user, fails with IngestaNoEncontradaError and reads no movement', async () => {
    const { uc, movs } = armar(null, []);

    const result = await uc.execute({ userId: 'user-1', ingestaId: 'ajena' });

    expect(result.isFail()).toBe(true);
    expect(result.getError()).toBeInstanceOf(IngestaNoEncontradaError);
    expect(movs.findPorIngesta).not.toHaveBeenCalled();
  });

  it('a FALLIDA import has no movements: no period, zero totals, and no movement query', async () => {
    const fallida: IngestaResumen = {
      ...PROCESADA,
      banco: null,
      estado: 'FALLIDA',
      motivoFallo: 'Banco no reconocido',
      totalTransacciones: 0,
    };
    const { uc, movs } = armar(fallida, []);

    const result = await uc.execute({ userId: 'user-1', ingestaId: 'ing-1' });

    expect(result.getValue()).toEqual({
      ingesta: fallida,
      resumen: { desde: null, hasta: null, totalCargos: 0n, totalAbonos: 0n },
      transacciones: [],
    });
    expect(movs.findPorIngesta).not.toHaveBeenCalled();
  });
});
