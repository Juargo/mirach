import { describe, it, expect, vi } from 'vitest';
import { SugerirTraspasosUseCase } from './sugerir-traspasos.use-case';
import type {
  ITraspasoSugeridosReader,
  LecturaTraspaso,
  FilaTraspasoLeida,
} from '../ports/traspaso.port';
import { perfilReaderConCorte } from '../../../test/support/perfil-presupuesto-reader.double';

const fila = (
  over: Partial<FilaTraspasoLeida> & { id: string },
): FilaTraspasoLeida => ({
  cuentaId: 'cta-1',
  fecha: new Date('2026-07-10T00:00:00.000Z'),
  cargo: 100_000n,
  abono: 0n,
  ignorado: false,
  sobregiro: false,
  enTraspaso: false,
  descripcion: 'Traspaso',
  origen: 'BCI',
  ...over,
});

function makeUseCase(lectura: LecturaTraspaso) {
  const leer = vi.fn().mockResolvedValue(lectura);
  const reader: ITraspasoSugeridosReader = { leer };
  const ultimoPeriodoConDatos = vi.fn().mockResolvedValue(null);
  const uc = new SugerirTraspasosUseCase(
    reader,
    { ultimoPeriodoConDatos },
    perfilReaderConCorte(),
  );
  return { uc, leer, ultimoPeriodoConDatos };
}

describe('SugerirTraspasosUseCase (rule 4)', () => {
  const c = fila({ id: 'c' });
  const a = fila({
    id: 'a',
    cuentaId: 'cta-2',
    cargo: 0n,
    abono: 100_000n,
    origen: 'Santander',
  });

  it('returns each suggested pair with id, fecha, descripcion, monto and origen per side', async () => {
    const { uc, leer } = makeUseCase({
      filas: [c, a],
      idsEnPeriodo: new Set(['c']),
      descartados: [],
    });

    const result = await uc.execute({ userId: 'user-a', periodo: '2026-07' });

    expect(leer).toHaveBeenCalledTimes(1);
    expect(leer.mock.calls[0][0]).toBe('user-a');
    const { periodo, sugerencias } = result.getValue();
    expect(periodo).toBe('2026-07');
    expect(sugerencias).toEqual([
      {
        cargo: {
          id: 'c',
          fecha: c.fecha,
          descripcion: 'Traspaso',
          monto: 100_000n,
          origen: 'BCI',
        },
        abono: {
          id: 'a',
          fecha: a.fecha,
          descripcion: 'Traspaso',
          monto: 100_000n,
          origen: 'Santander',
        },
      },
    ]);
  });

  it('leaves out discarded pairs', async () => {
    const { uc } = makeUseCase({
      filas: [c, a],
      idsEnPeriodo: new Set(['c', 'a']),
      descartados: [{ cargoId: 'c', abonoId: 'a' }],
    });
    const result = await uc.execute({ userId: 'user-a', periodo: '2026-07' });
    expect(result.getValue().sugerencias).toEqual([]);
  });

  it('fails on an invalid periodo without reading', async () => {
    const { uc, leer } = makeUseCase({
      filas: [],
      idsEnPeriodo: new Set(),
      descartados: [],
    });
    const result = await uc.execute({ userId: 'user-a', periodo: '2026-13' });
    expect(result.isFail()).toBe(true);
    expect(leer).not.toHaveBeenCalled();
  });

  it('resolves an absent periodo to the last month with data', async () => {
    const { uc, ultimoPeriodoConDatos } = makeUseCase({
      filas: [],
      idsEnPeriodo: new Set(),
      descartados: [],
    });
    const result = await uc.execute({ userId: 'user-a', periodo: undefined });
    expect(ultimoPeriodoConDatos).toHaveBeenCalledTimes(1);
    expect(result.isOk()).toBe(true);
  });
});
