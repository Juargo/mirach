import { eventosRequestSchema, MAX_EVENTOS_POR_LOTE } from './eventos.schema';

const teSirvio = (over: Record<string, unknown> = {}) => ({
  nombre: 'respuesta_te_sirvio',
  ocurridoEn: '2026-12-14T15:04:05.000Z',
  propiedades: { respuesta: 'si' },
  ...over,
});

const evento = (nombre: string, propiedades: Record<string, unknown>) => ({
  nombre,
  ocurridoEn: '2026-12-15T15:04:05.000-03:00',
  propiedades,
});

describe('eventosRequestSchema — POST /api/eventos (ADR-011 §2)', () => {
  it.each([true, false])(
    'accepts resumen_visto with conDatos %s (#389)',
    (conDatos) => {
      const parsed = eventosRequestSchema.safeParse({
        eventos: [evento('resumen_visto', { conDatos })],
      });

      expect(parsed.success).toBe(true);
    },
  );

  it.each(['ingreso', 'perfil', 'cartola'])(
    'accepts onboarding_paso with paso %s (#389)',
    (paso) => {
      const parsed = eventosRequestSchema.safeParse({
        eventos: [evento('onboarding_paso', { paso })],
      });

      expect(parsed.success).toBe(true);
    },
  );

  it.each([
    ['Banco de Chile', 'ayuda'],
    ['BancoEstado', 'subir_cartola'],
    ['BCI', 'ayuda'],
    ['Santander', 'subir_cartola'],
    ['Itaú', 'ayuda'],
  ])('accepts guia_banco_abierta for %s from %s (#389)', (banco, origen) => {
    const parsed = eventosRequestSchema.safeParse({
      eventos: [evento('guia_banco_abierta', { banco, origen })],
    });

    expect(parsed.success).toBe(true);
  });

  it('accepts a batch that mixes the app events', () => {
    const parsed = eventosRequestSchema.safeParse({
      eventos: [
        teSirvio(),
        evento('resumen_visto', { conDatos: true }),
        evento('onboarding_paso', { paso: 'perfil' }),
        evento('guia_banco_abierta', { banco: 'BCI', origen: 'ayuda' }),
      ],
    });

    expect(parsed.success).toBe(true);
  });

  it.each(['si', 'no'])(
    'accepts respuesta_te_sirvio with respuesta %s',
    (respuesta) => {
      const parsed = eventosRequestSchema.safeParse({
        eventos: [teSirvio({ propiedades: { respuesta } })],
      });

      expect(parsed.success).toBe(true);
    },
  );

  it(`accepts a batch of ${MAX_EVENTOS_POR_LOTE} and rejects ${MAX_EVENTOS_POR_LOTE + 1}`, () => {
    const lote = (n: number) => ({
      eventos: Array.from({ length: n }, () => teSirvio()),
    });

    expect(
      eventosRequestSchema.safeParse(lote(MAX_EVENTOS_POR_LOTE)).success,
    ).toBe(true);
    expect(
      eventosRequestSchema.safeParse(lote(MAX_EVENTOS_POR_LOTE + 1)).success,
    ).toBe(false);
  });

  it.each([
    ['an empty batch', { eventos: [] }],
    ['no eventos', {}],
    ['a userId in the body', { eventos: [teSirvio()], userId: 'otro' }],
    [
      'a name outside the closed list',
      { eventos: [teSirvio({ nombre: 'evento_inventado' })] },
    ],
    [
      'a server event (#389): only the API emits it',
      { eventos: [teSirvio({ nombre: 'cuenta_eliminada', propiedades: {} })] },
    ],
    [
      'a respuesta outside the closed list',
      { eventos: [teSirvio({ propiedades: { respuesta: 'tal vez' } })] },
    ],
    [
      'free text in propiedades',
      {
        eventos: [
          teSirvio({
            propiedades: { respuesta: 'no', comentario: 'no entendí nada' },
          }),
        ],
      },
    ],
    [
      'an amount in propiedades',
      {
        eventos: [teSirvio({ propiedades: { respuesta: 'si', monto: 15000 } })],
      },
    ],
    ['no propiedades', { eventos: [teSirvio({ propiedades: undefined })] }],
    [
      'resumen_visto with conDatos as text',
      { eventos: [evento('resumen_visto', { conDatos: 'si' })] },
    ],
    [
      'resumen_visto with an amount',
      { eventos: [evento('resumen_visto', { conDatos: true, monto: 1 })] },
    ],
    [
      'resumen_visto with the te_sirvio properties',
      { eventos: [evento('resumen_visto', { respuesta: 'si' })] },
    ],
    [
      'onboarding_paso with a step outside the closed list',
      { eventos: [evento('onboarding_paso', { paso: 'bienvenida' })] },
    ],
    [
      'onboarding_paso with a step number',
      { eventos: [evento('onboarding_paso', { paso: 2 })] },
    ],
    [
      'guia_banco_abierta with an unknown bank',
      {
        eventos: [
          evento('guia_banco_abierta', { banco: 'Falabella', origen: 'ayuda' }),
        ],
      },
    ],
    [
      'guia_banco_abierta with an origin outside the closed list',
      {
        eventos: [
          evento('guia_banco_abierta', { banco: 'BCI', origen: 'inicio' }),
        ],
      },
    ],
    [
      'guia_banco_abierta without an origin',
      { eventos: [evento('guia_banco_abierta', { banco: 'BCI' })] },
    ],
    [
      'an extra field on the event',
      { eventos: [teSirvio({ email: 'a@b.cl' })] },
    ],
    [
      'a date that is not ISO-8601',
      { eventos: [teSirvio({ ocurridoEn: '14/12/2026' })] },
    ],
  ])('rejects %s', (_caso, body) => {
    expect(eventosRequestSchema.safeParse(body).success).toBe(false);
  });
});
