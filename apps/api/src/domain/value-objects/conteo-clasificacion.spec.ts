import { describe, expect, it } from 'vitest';
import { Bucket } from './bucket';
import { contarClasificacion } from './conteo-clasificacion';

const DESCONOCIDO = 'cat-desconocido';

describe('contarClasificacion (ADR-011 §1, classification quality)', () => {
  it('counts the spending rows and those in the default Desconocido', () => {
    expect(
      contarClasificacion(
        [
          { bucket: Bucket.Necesidades, categoriaId: 'cat-super' },
          { bucket: Bucket.Deseos, categoriaId: DESCONOCIDO },
          { bucket: Bucket.Ahorro, categoriaId: 'cat-fondo' },
        ],
        DESCONOCIDO,
      ),
    ).toEqual({ movimientos: 3, desconocidos: 1 });
  });

  it('leaves income rows out of both counts', () => {
    expect(
      contarClasificacion(
        [
          { bucket: Bucket.Ingreso, categoriaId: null },
          { bucket: Bucket.Deseos, categoriaId: DESCONOCIDO },
        ],
        DESCONOCIDO,
      ),
    ).toEqual({ movimientos: 1, desconocidos: 1 });
  });

  it('counts a spending row without a category as desconocido', () => {
    expect(
      contarClasificacion(
        [{ bucket: Bucket.Necesidades, categoriaId: null }],
        DESCONOCIDO,
      ),
    ).toEqual({ movimientos: 1, desconocidos: 1 });
  });

  it('gives zero for no rows', () => {
    expect(contarClasificacion([], DESCONOCIDO)).toEqual({
      movimientos: 0,
      desconocidos: 0,
    });
  });
});
