import { describe, expect, it } from 'vitest';
import { corteRetencionEventos } from './retencion-eventos';

describe('corteRetencionEventos (ADR-011 §2, 13-month retention)', () => {
  it('is the same instant 13 months earlier', () => {
    expect(corteRetencionEventos(new Date('2026-12-15T10:30:00.000Z'))).toEqual(
      new Date('2025-11-15T10:30:00.000Z'),
    );
  });

  it('moves a day the earlier month lacks to its last day', () => {
    expect(corteRetencionEventos(new Date('2027-03-31T00:00:00.000Z'))).toEqual(
      new Date('2026-02-28T00:00:00.000Z'),
    );
  });

  it('crosses the year when the month is January', () => {
    expect(corteRetencionEventos(new Date('2027-01-10T00:00:00.000Z'))).toEqual(
      new Date('2025-12-10T00:00:00.000Z'),
    );
  });

  it('lands on 29 February in a leap year and keeps the milliseconds', () => {
    expect(corteRetencionEventos(new Date('2029-03-31T23:59:59.999Z'))).toEqual(
      new Date('2028-02-29T23:59:59.999Z'),
    );
  });

  it('is always exactly 13 UTC calendar months back and before now', () => {
    for (
      let t = Date.UTC(2020, 0, 1);
      t < Date.UTC(2033, 0, 1);
      t += 7 * 3_600_000 + 13 * 60_000
    ) {
      const ahora = new Date(t);
      const corte = corteRetencionEventos(ahora);
      const meses =
        (ahora.getUTCFullYear() - corte.getUTCFullYear()) * 12 +
        ahora.getUTCMonth() -
        corte.getUTCMonth();
      expect(meses).toBe(13);
      expect(corte.getTime()).toBeLessThan(ahora.getTime());
    }
  });
});
