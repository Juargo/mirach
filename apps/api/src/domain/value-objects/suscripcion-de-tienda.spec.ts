import { EstadoSuscripcion, TiendaSuscripcion } from './plan';
import {
  suscripcionAReconciliar,
  type SuscripcionDeTienda,
} from './suscripcion-de-tienda';

const AHORA = new Date('2026-12-10T12:00:00.000Z');
const FUTURO = new Date('2027-01-10T12:00:00.000Z');
const MAS_FUTURO = new Date('2027-02-10T12:00:00.000Z');
const PASADO = new Date('2026-12-09T12:00:00.000Z');
const EN_36_HORAS = new Date('2026-12-12T00:00:00.000Z');

function tienda(
  cambios: Partial<SuscripcionDeTienda> = {},
): SuscripcionDeTienda {
  return {
    producto: 'plus_mensual',
    tienda: TiendaSuscripcion.AppStore,
    daAcceso: true,
    enGracia: false,
    seRenueva: true,
    venceEn: FUTURO,
    ...cambios,
  };
}

describe('suscripcionAReconciliar', () => {
  describe('estado (S17.4)', () => {
    it.each([
      ['sin acceso: vencida', { daAcceso: false }, EstadoSuscripcion.Vencida],
      [
        'con acceso y en gracia: en_gracia',
        { enGracia: true },
        EstadoSuscripcion.EnGracia,
      ],
      [
        'con acceso, en gracia y sin renovar: en_gracia',
        { enGracia: true, seRenueva: false },
        EstadoSuscripcion.EnGracia,
      ],
      [
        'con acceso y sin renovar: cancelada',
        { seRenueva: false },
        EstadoSuscripcion.Cancelada,
      ],
      ['con acceso y renovando: activa', {}, EstadoSuscripcion.Activa],
    ])('%s', (_nombre, cambios, estado) => {
      expect(suscripcionAReconciliar([tienda(cambios)], AHORA)).toEqual({
        estado,
        producto: 'plus_mensual',
        tienda: TiendaSuscripcion.AppStore,
        venceEn: FUTURO,
      });
    });
  });

  it('sin suscripciones no hay nada que guardar', () => {
    expect(suscripcionAReconciliar([], AHORA)).toBeUndefined();
  });

  describe('elección entre varias', () => {
    it('entre las que dan acceso, la de fecha más tardía', () => {
      const elegida = suscripcionAReconciliar(
        [
          tienda({ producto: 'a', venceEn: FUTURO }),
          tienda({ producto: 'b', venceEn: MAS_FUTURO }),
          tienda({ producto: 'c', venceEn: FUTURO }),
        ],
        AHORA,
      );
      expect(elegida).toMatchObject({ producto: 'b', venceEn: MAS_FUTURO });
    });

    it('una que da acceso gana a otra sin acceso con fecha más tardía', () => {
      const elegida = suscripcionAReconciliar(
        [
          tienda({ producto: 'vencida', daAcceso: false, venceEn: MAS_FUTURO }),
          tienda({ producto: 'viva', venceEn: FUTURO }),
        ],
        AHORA,
      );
      expect(elegida).toMatchObject({
        producto: 'viva',
        estado: EstadoSuscripcion.Activa,
      });
    });

    it('sin ninguna con acceso, la de fecha más tardía', () => {
      const elegida = suscripcionAReconciliar(
        [
          tienda({ producto: 'a', daAcceso: false, venceEn: PASADO }),
          tienda({
            producto: 'b',
            daAcceso: false,
            venceEn: new Date('2026-12-05T00:00:00.000Z'),
          }),
        ],
        AHORA,
      );
      expect(elegida).toEqual({
        estado: EstadoSuscripcion.Vencida,
        producto: 'a',
        tienda: TiendaSuscripcion.AppStore,
        venceEn: PASADO,
      });
    });

    it('guarda la tienda de la elegida', () => {
      const elegida = suscripcionAReconciliar(
        [
          tienda({ venceEn: FUTURO }),
          tienda({ tienda: TiendaSuscripcion.PlayStore, venceEn: MAS_FUTURO }),
        ],
        AHORA,
      );
      expect(elegida?.tienda).toBe(TiendaSuscripcion.PlayStore);
    });
  });

  describe('fecha sin utilidad con acceso (regla de las 36 horas)', () => {
    it.each([
      ['falta', undefined],
      ['ya pasó', PASADO],
      ['es ahora mismo', AHORA],
    ])(
      'si la fecha %s, vence 36 horas después de la corrida',
      (_n, venceEn) => {
        expect(
          suscripcionAReconciliar([tienda({ venceEn })], AHORA)?.venceEn,
        ).toEqual(EN_36_HORAS);
      },
    );

    it('en gracia con fecha pasada también se sostiene 36 horas', () => {
      expect(
        suscripcionAReconciliar(
          [tienda({ enGracia: true, venceEn: PASADO })],
          AHORA,
        ),
      ).toMatchObject({
        estado: EstadoSuscripcion.EnGracia,
        venceEn: EN_36_HORAS,
      });
    });

    it('con una fecha futura se respeta, aunque sea cercana', () => {
      const cerca = new Date('2026-12-10T12:00:01.000Z');
      expect(
        suscripcionAReconciliar([tienda({ venceEn: cerca })], AHORA)?.venceEn,
      ).toEqual(cerca);
    });

    it('sin acceso no se extiende: conserva su fecha, o es ahora si falta', () => {
      expect(
        suscripcionAReconciliar(
          [tienda({ daAcceso: false, venceEn: PASADO })],
          AHORA,
        )?.venceEn,
      ).toEqual(PASADO);
      expect(
        suscripcionAReconciliar(
          [tienda({ daAcceso: false, venceEn: undefined })],
          AHORA,
        )?.venceEn,
      ).toEqual(AHORA);
    });
  });
});
