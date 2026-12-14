import {
  TOPE_SESION_MS,
  TTL_SESION_ANONIMA_MS,
  TTL_SESION_MS,
  calcularExpiracion,
  calcularExpiracionAnonima,
  calcularRenovacion,
  estaExpirada,
  superaTope,
} from './duracion-sesion';

describe('duracion-sesion', () => {
  describe('TTL_SESION_MS', () => {
    it('equals exactly 30 days in milliseconds (ADR-006 §6)', () => {
      expect(TTL_SESION_MS).toBe(30 * 24 * 60 * 60 * 1000);
    });
  });

  describe('calcularExpiracion(ahora)', () => {
    it('returns ahora + 30 days, exactly', () => {
      const ahora = new Date('2026-07-15T12:00:00.000Z');

      const expiracion = calcularExpiracion(ahora);

      expect(expiracion.toISOString()).toBe('2026-08-14T12:00:00.000Z');
    });

    it('is pure — same input always produces the same output, no Date.now() drift', () => {
      const ahora = new Date('2026-01-01T00:00:00.000Z');

      const first = calcularExpiracion(ahora);
      const second = calcularExpiracion(ahora);

      expect(first.getTime()).toBe(second.getTime());
    });

    it('crosses a month/year boundary correctly', () => {
      const ahora = new Date('2026-12-28T00:00:00.000Z');

      const expiracion = calcularExpiracion(ahora);

      expect(expiracion.toISOString()).toBe('2027-01-27T00:00:00.000Z');
    });
  });

  describe('estaExpirada(expiresAt, ahora)', () => {
    it('false when ahora is strictly before expiresAt', () => {
      const expiresAt = new Date('2026-07-22T12:00:00.000Z');
      const ahora = new Date('2026-07-22T11:59:59.999Z');

      expect(estaExpirada(expiresAt, ahora)).toBe(false);
    });

    it('true when ahora is exactly at expiresAt (boundary is inclusive of expiry)', () => {
      const expiresAt = new Date('2026-07-22T12:00:00.000Z');
      const ahora = new Date('2026-07-22T12:00:00.000Z');

      expect(estaExpirada(expiresAt, ahora)).toBe(true);
    });

    it('true when ahora is after expiresAt', () => {
      const expiresAt = new Date('2026-07-22T12:00:00.000Z');
      const ahora = new Date('2026-07-23T00:00:00.000Z');

      expect(estaExpirada(expiresAt, ahora)).toBe(true);
    });
  });
});

describe('duracion-sesion — anonymous account (ADR-013)', () => {
  const AHORA = new Date('2026-11-12T00:00:00.000Z');

  it('an anonymous session lasts exactly 365 days', () => {
    expect(TTL_SESION_ANONIMA_MS).toBe(365 * 24 * 60 * 60 * 1000);
    expect(calcularExpiracionAnonima(AHORA).toISOString()).toBe(
      '2027-11-12T00:00:00.000Z',
    );
  });

  const creadoEn = new Date('2020-01-01T00:00:00.000Z');

  it('is renewed to 365 days from now once more than a day of its life has been used, with no cap', () => {
    const emitidaHaceUnDiaYUnMs = new Date(
      AHORA.getTime() + TTL_SESION_ANONIMA_MS - 24 * 60 * 60 * 1000 - 1,
    );

    expect(
      calcularRenovacion(
        { expiresAt: emitidaHaceUnDiaYUnMs, creadoEn, anonima: true },
        AHORA,
      ),
    ).toEqual(calcularExpiracionAnonima(AHORA));
  });

  it('is not renewed within the first day after the last renewal', () => {
    const emitidaHaceUnDia = new Date(
      AHORA.getTime() + TTL_SESION_ANONIMA_MS - 24 * 60 * 60 * 1000,
    );

    expect(
      calcularRenovacion(
        { expiresAt: emitidaHaceUnDia, creadoEn, anonima: true },
        AHORA,
      ),
    ).toBeNull();
    expect(
      calcularRenovacion(
        {
          expiresAt: calcularExpiracionAnonima(AHORA),
          creadoEn,
          anonima: true,
        },
        AHORA,
      ),
    ).toBeNull();
  });
});

describe('duracion-sesion — linked account, sliding session (ADR-006 §6)', () => {
  const DIA_MS = 24 * 60 * 60 * 1000;
  const AHORA = new Date('2026-12-14T00:00:00.000Z');

  it('the absolute cap is exactly 180 days', () => {
    expect(TOPE_SESION_MS).toBe(180 * DIA_MS);
  });

  it('superaTope: false one ms before 180 days, true at exactly 180 days', () => {
    const creadoEn = new Date(AHORA.getTime() - 180 * DIA_MS);

    expect(superaTope(creadoEn, new Date(AHORA.getTime() - 1))).toBe(false);
    expect(superaTope(creadoEn, AHORA)).toBe(true);
  });

  it('is renewed to 30 days from now once more than a day of its life has been used', () => {
    const creadoEn = new Date(AHORA.getTime() - 10 * DIA_MS);
    const expiresAt = new Date(AHORA.getTime() + 20 * DIA_MS);

    expect(
      calcularRenovacion({ expiresAt, creadoEn, anonima: false }, AHORA),
    ).toEqual(new Date('2027-01-13T00:00:00.000Z'));
  });

  it('is not renewed within a day of the last renewal (at most one write a day)', () => {
    const creadoEn = new Date(AHORA.getTime() - 10 * DIA_MS);
    const expiresAt = new Date(AHORA.getTime() + 30 * DIA_MS - DIA_MS);

    expect(
      calcularRenovacion({ expiresAt, creadoEn, anonima: false }, AHORA),
    ).toBeNull();
  });

  it('never goes past 180 days from its creation, however much it is used', () => {
    const creadoEn = new Date(AHORA.getTime() - 170 * DIA_MS);
    const expiresAt = new Date(AHORA.getTime() + 2 * DIA_MS);

    expect(
      calcularRenovacion({ expiresAt, creadoEn, anonima: false }, AHORA),
    ).toEqual(new Date(creadoEn.getTime() + 180 * DIA_MS));
  });

  it('once it reaches the cap it is no longer renewed and simply expires', () => {
    const creadoEn = new Date(AHORA.getTime() - 175 * DIA_MS);
    const expiresAt = new Date(creadoEn.getTime() + 180 * DIA_MS);

    expect(
      calcularRenovacion({ expiresAt, creadoEn, anonima: false }, AHORA),
    ).toBeNull();
  });
});
