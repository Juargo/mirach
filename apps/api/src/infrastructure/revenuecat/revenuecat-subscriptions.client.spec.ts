import { TiendaSuscripcion } from '../../domain/value-objects/plan';
import { RevenueCatSubscriptionsClient } from './revenuecat-subscriptions.client';

const CLAVE = 'sk_clave_secreta_de_prueba';
const PROYECTO = 'proj_123';
const FIN = Date.UTC(2027, 0, 10, 12);

function item(cambios: Record<string, unknown> = {}) {
  return {
    object: 'subscription',
    store: 'app_store',
    product_id: 'plus_mensual',
    gives_access: true,
    status: 'active',
    auto_renewal_status: 'will_renew',
    current_period_ends_at: FIN,
    ...cambios,
  };
}

const json = (cuerpo: unknown, init: ResponseInit = { status: 200 }) =>
  new Response(JSON.stringify(cuerpo), init);

function crear(...respuestas: Array<Response | Error>) {
  const pendientes = [...respuestas];
  const fetchFalso = vi.fn(
    async (_url: string | URL | Request, _init?: RequestInit) => {
      const siguiente = pendientes.shift();
      if (siguiente === undefined) {
        throw new Error('sin respuesta preparada');
      }
      if (siguiente instanceof Error) {
        throw siguiente;
      }
      return siguiente;
    },
  );
  const sleep = vi.fn().mockResolvedValue(undefined);
  const cliente = new RevenueCatSubscriptionsClient({
    apiKey: CLAVE,
    projectId: PROYECTO,
    fetch: fetchFalso,
    sleep,
  });
  return { cliente, fetchFalso, sleep };
}

describe('RevenueCatSubscriptionsClient', () => {
  it('pide las suscripciones del cliente con la clave en Authorization', async () => {
    const { cliente, fetchFalso } = crear(
      json({ items: [item()], next_page: null }),
    );

    const resultado = await cliente.suscripciones('user/1');

    expect(fetchFalso).toHaveBeenCalledOnce();
    const [url, init] = fetchFalso.mock.calls[0];
    expect(url).toBe(
      'https://api.revenuecat.com/v2/projects/proj_123/customers/user%2F1/subscriptions',
    );
    expect(init?.headers).toMatchObject({ Authorization: `Bearer ${CLAVE}` });
    expect(resultado.getValue()).toEqual([
      {
        producto: 'plus_mensual',
        tienda: TiendaSuscripcion.AppStore,
        daAcceso: true,
        enGracia: false,
        seRenueva: true,
        venceEn: new Date(FIN),
      },
    ]);
  });

  it.each([
    ['in_grace_period', true],
    ['in_billing_retry', true],
    ['active', false],
    ['trialing', false],
  ])('el estado %s: enGracia %s', async (status, enGracia) => {
    const { cliente } = crear(json({ items: [item({ status })] }));

    expect((await cliente.suscripciones('u')).getValue()[0]?.enGracia).toBe(
      enGracia,
    );
  });

  it('will_not_renew es seRenueva false; otro valor o ausente, true', async () => {
    const { cliente } = crear(
      json({
        items: [
          item({ auto_renewal_status: 'will_not_renew' }),
          item({ auto_renewal_status: 'will_renew' }),
          item({ auto_renewal_status: undefined }),
        ],
      }),
    );

    expect(
      (await cliente.suscripciones('u')).getValue().map((s) => s.seRenueva),
    ).toEqual([false, true, true]);
  });

  it('mapea play_store y descarta las demás tiendas', async () => {
    const { cliente } = crear(
      json({
        items: [
          item({ store: 'stripe', product_id: 'web' }),
          item({ store: 'play_store', product_id: 'plus_anual' }),
          item({ store: 'promotional', gives_access: 'si' }),
        ],
      }),
    );

    const lista = (await cliente.suscripciones('u')).getValue();

    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({
      producto: 'plus_anual',
      tienda: TiendaSuscripcion.PlayStore,
    });
  });

  it('current_period_ends_at ausente o null es sin fecha', async () => {
    const { cliente } = crear(
      json({
        items: [
          item({ current_period_ends_at: null }),
          item({ current_period_ends_at: undefined }),
        ],
      }),
    );

    expect(
      (await cliente.suscripciones('u')).getValue().map((s) => s.venceEn),
    ).toEqual([undefined, undefined]);
  });

  it('sigue next_page hasta la última página y junta todo', async () => {
    const { cliente, fetchFalso } = crear(
      json({
        items: [item({ product_id: 'a' })],
        next_page:
          '/v2/projects/proj_123/customers/u/subscriptions?starting_after=a',
      }),
      json({ items: [item({ product_id: 'b' })], next_page: null }),
    );

    const lista = (await cliente.suscripciones('u')).getValue();

    expect(lista.map((s) => s.producto)).toEqual(['a', 'b']);
    expect(fetchFalso.mock.calls[1][0]).toBe(
      'https://api.revenuecat.com/v2/projects/proj_123/customers/u/subscriptions?starting_after=a',
    );
  });

  it('no sigue un next_page hacia otro servidor ni envía allí la clave', async () => {
    const { cliente, fetchFalso } = crear(
      json({ items: [], next_page: 'https://malo.example/robar' }),
    );

    const resultado = await cliente.suscripciones('u');

    expect(resultado.isFail()).toBe(true);
    expect(fetchFalso).toHaveBeenCalledOnce();
  });

  it('un next_page que se repite sin fin termina en fallo', async () => {
    const pagina = () =>
      json({ items: [], next_page: '/v2/projects/proj_123/x?p=1' });
    const { cliente } = crear(...Array.from({ length: 30 }, pagina));

    expect((await cliente.suscripciones('u')).isFail()).toBe(true);
  });

  it('un 404 (cliente desconocido) es una lista vacía', async () => {
    const { cliente } = crear(json({ message: 'not found' }, { status: 404 }));

    const resultado = await cliente.suscripciones('u');

    expect(resultado.isOk()).toBe(true);
    expect(resultado.getValue()).toEqual([]);
  });

  describe('429', () => {
    it('espera Retry-After y reintenta una vez', async () => {
      const { cliente, fetchFalso, sleep } = crear(
        new Response('', { status: 429, headers: { 'Retry-After': '2' } }),
        json({ items: [item()] }),
      );

      const resultado = await cliente.suscripciones('u');

      expect(sleep).toHaveBeenCalledExactlyOnceWith(2000);
      expect(fetchFalso).toHaveBeenCalledTimes(2);
      expect(resultado.getValue()).toHaveLength(1);
    });

    it('un segundo 429 falla sin esperar de nuevo', async () => {
      const limite = () =>
        new Response('', { status: 429, headers: { 'Retry-After': '1' } });
      const { cliente, fetchFalso, sleep } = crear(limite(), limite());

      const resultado = await cliente.suscripciones('u');

      expect(resultado.isFail()).toBe(true);
      expect(resultado.getError().message).toBe('RevenueCat respondió 429');
      expect(sleep).toHaveBeenCalledOnce();
      expect(fetchFalso).toHaveBeenCalledTimes(2);
    });

    it.each([
      ['sin Retry-After', {}],
      ['con Retry-After inválido', { 'Retry-After': 'pronto' }],
      ['con Retry-After de más de 60 segundos', { 'Retry-After': '61' }],
    ])('%s: falla sin esperar ni reintentar', async (_n, headers) => {
      const { cliente, fetchFalso, sleep } = crear(
        new Response('', { status: 429, headers }),
      );

      expect((await cliente.suscripciones('u')).isFail()).toBe(true);
      expect(sleep).not.toHaveBeenCalled();
      expect(fetchFalso).toHaveBeenCalledOnce();
    });
  });

  describe('fallos', () => {
    it.each([500, 503, 401])('el estado %s es un fallo', async (status) => {
      const { cliente } = crear(new Response('', { status }));

      const resultado = await cliente.suscripciones('u');

      expect(resultado.isFail()).toBe(true);
      expect(resultado.getError().message).toBe(
        `RevenueCat respondió ${status}`,
      );
    });

    it('un error de red es un fallo', async () => {
      const { cliente } = crear(new TypeError('fetch failed'));

      expect((await cliente.suscripciones('u')).isFail()).toBe(true);
    });

    it.each([
      ['JSON mal formado', new Response('{no es json', { status: 200 })],
      ['cuerpo que no es un objeto', json([1, 2])],
      ['sin items', json({ next_page: null })],
      ['items que no es una lista', json({ items: 'x' })],
      ['un item que no es un objeto', json({ items: ['x'] })],
      [
        'gives_access que no es booleano',
        json({ items: [item({ gives_access: 'true' })] }),
      ],
      ['sin product_id', json({ items: [item({ product_id: '' })] })],
      [
        'fecha en segundos con decimales',
        json({ items: [item({ current_period_ends_at: 1.5 })] }),
      ],
      [
        'fecha como texto',
        json({ items: [item({ current_period_ends_at: '2027-01-10' })] }),
      ],
      ['next_page que no es texto', json({ items: [], next_page: 5 })],
    ])('%s es un fallo', async (_nombre, respuesta) => {
      const { cliente } = crear(respuesta);

      expect((await cliente.suscripciones('u')).isFail()).toBe(true);
    });

    it('el mensaje de fallo no lleva la clave ni la cuenta', async () => {
      const { cliente } = crear(
        new TypeError(`fetch failed ${CLAVE} cuenta-secreta`),
      );

      const mensaje = (await cliente.suscripciones('cuenta-secreta')).getError()
        .message;

      expect(mensaje).not.toContain(CLAVE);
      expect(mensaje).not.toContain('cuenta-secreta');
    });
  });
});
