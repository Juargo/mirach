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
});
