import { describe, it, expect } from 'vitest';
import {
  motivoNoTraspaso,
  sugerirTraspasos,
  type FilaTraspaso,
} from './traspaso';

function fila(over: Partial<FilaTraspaso> & { id: string }): FilaTraspaso {
  return {
    cuentaId: 'cta-1',
    fecha: new Date('2026-12-10T00:00:00.000Z'),
    cargo: 100_000n,
    abono: 0n,
    ignorado: false,
    sobregiro: false,
    enTraspaso: false,
    ...over,
  };
}

const cargo = (over: Partial<FilaTraspaso> = {}) =>
  fila({ id: 'c', cuentaId: 'cta-1', cargo: 100_000n, abono: 0n, ...over });
const abono = (over: Partial<FilaTraspaso> = {}) =>
  fila({ id: 'a', cuentaId: 'cta-2', cargo: 0n, abono: 100_000n, ...over });

describe('motivoNoTraspaso (rule 4 pair criteria)', () => {
  it('accepts a charge and a credit of the same amount in different accounts', () => {
    expect(motivoNoTraspaso(cargo(), abono())).toBeNull();
  });

  it('rejects two rows of the same account', () => {
    expect(motivoNoTraspaso(cargo(), abono({ cuentaId: 'cta-1' }))).toBe(
      'NO_COINCIDEN',
    );
  });

  it('rejects different amounts', () => {
    expect(motivoNoTraspaso(cargo(), abono({ abono: 100_001n }))).toBe(
      'NO_COINCIDEN',
    );
  });

  it('accepts dates up to 3 calendar days apart, in either order', () => {
    const tarde = new Date('2026-12-13T00:00:00.000Z');
    const temprano = new Date('2026-12-07T00:00:00.000Z');
    expect(motivoNoTraspaso(cargo(), abono({ fecha: tarde }))).toBeNull();
    expect(motivoNoTraspaso(cargo(), abono({ fecha: temprano }))).toBeNull();
  });

  it('rejects dates 4 calendar days apart', () => {
    const lejos = new Date('2026-12-14T00:00:00.000Z');
    expect(motivoNoTraspaso(cargo(), abono({ fecha: lejos }))).toBe(
      'NO_COINCIDEN',
    );
  });

  it('counts calendar days, not elapsed hours', () => {
    const noche = cargo({ fecha: new Date('2026-12-10T23:59:00.000Z') });
    const madrugada = abono({ fecha: new Date('2026-12-14T00:01:00.000Z') });
    expect(motivoNoTraspaso(noche, madrugada)).toBe('NO_COINCIDEN');
  });

  it('rejects a charge row that is really a credit (swapped sides)', () => {
    expect(motivoNoTraspaso(abono({ id: 'x' }), cargo({ id: 'y' }))).toBe(
      'NO_COINCIDEN',
    );
  });

  it('rejects a row with both cargo and abono', () => {
    expect(motivoNoTraspaso(cargo({ abono: 5n }), abono())).toBe(
      'NO_COINCIDEN',
    );
  });

  it('rejects an ignored row on either side', () => {
    expect(motivoNoTraspaso(cargo({ ignorado: true }), abono())).toBe(
      'NO_COINCIDEN',
    );
    expect(motivoNoTraspaso(cargo(), abono({ ignorado: true }))).toBe(
      'NO_COINCIDEN',
    );
  });

  it('rejects an overdraft row on either side', () => {
    expect(motivoNoTraspaso(cargo({ sobregiro: true }), abono())).toBe(
      'NO_COINCIDEN',
    );
    expect(motivoNoTraspaso(cargo(), abono({ sobregiro: true }))).toBe(
      'NO_COINCIDEN',
    );
  });

  it('reports a row already in a confirmed transfer as its own reason', () => {
    expect(motivoNoTraspaso(cargo({ enTraspaso: true }), abono())).toBe(
      'YA_EN_TRASPASO',
    );
    expect(motivoNoTraspaso(cargo(), abono({ enTraspaso: true }))).toBe(
      'YA_EN_TRASPASO',
    );
  });
});

describe('sugerirTraspasos', () => {
  const ids = (...x: string[]) => new Set(x);

  it('suggests a valid pair when one row falls in the period', () => {
    const c = cargo();
    const a = abono();
    const r = sugerirTraspasos([c, a], [], ids('c'));
    expect(r).toEqual([{ cargo: c, abono: a }]);
  });

  it('suggests nothing when neither row falls in the period', () => {
    expect(sugerirTraspasos([cargo(), abono()], [], ids())).toEqual([]);
  });

  it('suggests nothing without the second account', () => {
    const r = sugerirTraspasos(
      [cargo(), cargo({ id: 'c2', cuentaId: 'cta-1' })],
      [],
      ids('c', 'c2'),
    );
    expect(r).toEqual([]);
  });

  it('leaves out a discarded pair but keeps other pairs of its rows', () => {
    const c = cargo();
    const a1 = abono({ id: 'a1' });
    const a2 = abono({ id: 'a2', fecha: new Date('2026-12-12T00:00:00.000Z') });
    const r = sugerirTraspasos(
      [c, a1, a2],
      [{ cargoId: 'c', abonoId: 'a1' }],
      ids('c', 'a1', 'a2'),
    );
    expect(r.map((p) => [p.cargo.id, p.abono.id])).toEqual([['c', 'a2']]);
  });

  it('uses each movement in at most one suggestion, smallest gap first', () => {
    const c = cargo();
    const lejano = abono({
      id: 'a-lejano',
      fecha: new Date('2026-12-13T00:00:00.000Z'),
    });
    const cercano = abono({ id: 'a-cercano' });
    const r = sugerirTraspasos([c, lejano, cercano], [], ids('c'));
    expect(r.map((p) => [p.cargo.id, p.abono.id])).toEqual([
      ['c', 'a-cercano'],
    ]);
  });

  it('breaks a gap tie by charge date, then ids', () => {
    const abonoComun = abono({ id: 'a' });
    const cTarde = cargo({
      id: 'c-tarde',
      fecha: new Date('2026-12-11T00:00:00.000Z'),
      cuentaId: 'cta-1',
    });
    const cTemprano = cargo({
      id: 'c-temprano',
      fecha: new Date('2026-12-09T00:00:00.000Z'),
      cuentaId: 'cta-1',
    });
    const r = sugerirTraspasos(
      [cTarde, cTemprano, abonoComun],
      [],
      ids('c-tarde', 'c-temprano', 'a'),
    );
    expect(r.map((p) => p.cargo.id)).toEqual(['c-temprano']);
  });

  it('ignores rows already in a confirmed transfer', () => {
    const r = sugerirTraspasos(
      [cargo({ enTraspaso: true }), abono()],
      [],
      ids('c', 'a'),
    );
    expect(r).toEqual([]);
  });
});
