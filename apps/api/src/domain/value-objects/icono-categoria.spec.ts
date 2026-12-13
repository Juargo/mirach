import { describe, it, expect } from 'vitest';
import {
  ICONOS_CATEGORIA,
  ICONOS_CATEGORIA_RETIRADOS,
  esIconoCategoria,
} from './icono-categoria';

describe('ICONOS_CATEGORIA', () => {
  it('is exactly the 24-icon set of CLA-11, in its order', () => {
    expect(ICONOS_CATEGORIA).toEqual([
      'shopping-cart',
      'car',
      'bus',
      'pill',
      'heart-pulse',
      'house',
      'zap',
      'credit-card',
      'shopping-bag',
      'package',
      'tv',
      'coffee',
      'utensils',
      'piggy-bank',
      'trending-up',
      'paw-print',
      'book',
      'shirt',
      'plane',
      'gift',
      'smartphone',
      'dumbbell',
      'arrow-left-right',
      'circle-help',
    ]);
    expect(new Set(ICONOS_CATEGORIA).size).toBe(24);
  });

  it('keeps the six values CLA-11 dropped apart, none of them offered', () => {
    expect(ICONOS_CATEGORIA_RETIRADOS).toEqual([
      'fuel',
      'wifi',
      'graduation-cap',
      'shield',
      'bike',
      'gamepad-2',
    ]);
    for (const retirado of ICONOS_CATEGORIA_RETIRADOS) {
      expect(ICONOS_CATEGORIA).not.toContain(retirado);
    }
  });

  it('cada nombre es un identificador lucide kebab-case (minúsculas, dígitos, guiones)', () => {
    for (const nombre of ICONOS_CATEGORIA) {
      expect(nombre).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });
});

describe('esIconoCategoria', () => {
  it('true para un nombre presente en la allowlist', () => {
    expect(esIconoCategoria('shopping-cart')).toBe(true);
    expect(esIconoCategoria('piggy-bank')).toBe(true);
  });

  it('false para un nombre lucide real pero ausente de la allowlist (CATICO-01)', () => {
    // 'home' es un export real de lucide (alias deprecado) pero no está
    // en la allowlist curada — debe rechazarse igual que cualquier string.
    expect(esIconoCategoria('home')).toBe(false);
  });

  it('true for the values CLA-11 dropped: app versions already published still offer them (ADR-005)', () => {
    for (const retirado of ICONOS_CATEGORIA_RETIRADOS) {
      expect(esIconoCategoria(retirado)).toBe(true);
    }
  });

  it('false para un string arbitrario que no es un icono lucide', () => {
    expect(esIconoCategoria('not-a-real-icon')).toBe(false);
  });

  it('false para valores no-string (undefined, null, number)', () => {
    expect(esIconoCategoria(undefined)).toBe(false);
    expect(esIconoCategoria(null)).toBe(false);
    expect(esIconoCategoria(42)).toBe(false);
  });
});
