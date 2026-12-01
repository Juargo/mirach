import { loadEnv } from './env';

function omit<T extends object, K extends keyof T>(
  source: T,
  key: K,
): Omit<T, K> {
  const clone = { ...source };
  delete clone[key];
  return clone;
}

/** 32 bytes de ceros en base64 — clave válida solo para fixtures de test. */
const VALID_ENCRYPTION_KEY = Buffer.alloc(32, 1).toString('base64');

const baseDevSource = {
  NODE_ENV: 'development',
  PORT: '3000',
  DATABASE_URL: 'postgres://user:pass@localhost:5432/moneydiary',
  API_KEY: 'a'.repeat(16),
  COOKIE_SECURE: 'false',
  ENCRYPTION_KEY: VALID_ENCRYPTION_KEY,
};

const baseTestSource = {
  ...baseDevSource,
  NODE_ENV: 'test',
};

const baseProdSource = {
  NODE_ENV: 'production',
  PORT: '3000',
  DATABASE_URL:
    'postgresql://postgres.cpudmeahqjiuvpqvvizg:pw@aws-1-us-west-2.pooler.supabase.com:6543/postgres',
  API_KEY: 'a'.repeat(16),
  COOKIE_SECURE: 'true',
  ENCRYPTION_KEY: VALID_ENCRYPTION_KEY,
};

describe('loadEnv — happy path per NODE_ENV', () => {
  it('development: acepta DB localhost y devuelve un Env tipado e inmutable', () => {
    const env = loadEnv(baseDevSource);

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3000);
    expect(env.DATABASE_URL).toBe(baseDevSource.DATABASE_URL);
    expect(env.COOKIE_SECURE).toBe(false);
    expect(Object.isFrozen(env)).toBe(true);
  });

  it('test: acepta DB localhost', () => {
    const env = loadEnv(baseTestSource);

    expect(env.NODE_ENV).toBe('test');
    expect(env.DATABASE_URL).toBe(baseTestSource.DATABASE_URL);
  });

  it('production: acepta host Supabase y COOKIE_SECURE=true', () => {
    const env = loadEnv(baseProdSource);

    expect(env.NODE_ENV).toBe('production');
    expect(env.COOKIE_SECURE).toBe(true);
    expect(env.DATABASE_URL).toBe(baseProdSource.DATABASE_URL);
  });

  it('NODE_ENV ausente cae a development por default (default seguro)', () => {
    const env = loadEnv(omit(baseDevSource, 'NODE_ENV'));

    expect(env.NODE_ENV).toBe('development');
  });

  it('rate-limit vars aplican los defaults documentados cuando están ausentes', () => {
    const env = loadEnv(baseDevSource);

    expect(env.LOGIN_RATELIMIT_MAX_EMAIL).toBe(5);
    expect(env.LOGIN_RATELIMIT_MAX_IP).toBe(20);
    expect(env.LOGIN_RATELIMIT_WINDOW_MS).toBe(900000);
  });

  it('DIRECT_URL tiene precedencia sobre DATABASE_URL para la validación de host', () => {
    const env = loadEnv({
      ...baseDevSource,
      DATABASE_URL:
        'postgresql://postgres:pw@db.cpudmeahqjiuvpqvvizg.supabase.co:5432/postgres',
      DIRECT_URL: 'postgres://user:pass@localhost:5432/moneydiary-direct',
    });

    expect(env.DIRECT_URL).toBe(
      'postgres://user:pass@localhost:5432/moneydiary-direct',
    );
  });
});

describe('loadEnv — reglas superRefine por entorno (ENV-02/03/04)', () => {
  it('production rechaza COOKIE_SECURE=false', () => {
    expect(() =>
      loadEnv({ ...baseProdSource, COOKIE_SECURE: 'false' }),
    ).toThrow(/COOKIE_SECURE/);
  });

  it('production rechaza un host de BD que no es Supabase', () => {
    expect(() =>
      loadEnv({
        ...baseProdSource,
        DATABASE_URL: 'postgres://user:pass@localhost:5432/moneydiary',
      }),
    ).toThrow(/Supabase/);
  });

  it('production rechaza ALLOW_DESTRUCTIVE_DB definido', () => {
    expect(() =>
      loadEnv({ ...baseProdSource, ALLOW_DESTRUCTIVE_DB: '1' }),
    ).toThrow(/ALLOW_DESTRUCTIVE_DB/);
  });

  it('development rechaza un host de BD que no es localhost', () => {
    expect(() =>
      loadEnv({
        ...baseDevSource,
        DATABASE_URL:
          'postgresql://postgres:pw@db.cpudmeahqjiuvpqvvizg.supabase.co:5432/postgres',
      }),
    ).toThrow(/localhost/);
  });

  it('test rechaza un host de BD que no es localhost', () => {
    expect(() =>
      loadEnv({
        ...baseTestSource,
        DATABASE_URL:
          'postgresql://postgres:pw@db.cpudmeahqjiuvpqvvizg.supabase.co:5432/postgres',
      }),
    ).toThrow(/localhost/);
  });
});

describe('loadEnv — LOCALHOST_PATTERN anclado, no substring (design.md §3)', () => {
  it('development rechaza un host remoto que contiene la substring "localhost"', () => {
    expect(() =>
      loadEnv({
        ...baseDevSource,
        DATABASE_URL:
          'postgres://user:pass@my-localhost-mirror.attacker.example.com:5432/db',
      }),
    ).toThrow(/localhost/);
  });

  it('test rechaza un host remoto que contiene la substring "localhost"', () => {
    expect(() =>
      loadEnv({
        ...baseTestSource,
        DATABASE_URL:
          'postgres://user:pass@my-localhost-mirror.attacker.example.com:5432/db',
      }),
    ).toThrow(/localhost/);
  });

  it('development acepta loopback IPv6 [::1]', () => {
    const env = loadEnv({
      ...baseDevSource,
      DATABASE_URL: 'postgres://user:pass@[::1]:5432/db',
    });

    expect(env.DATABASE_URL).toBe('postgres://user:pass@[::1]:5432/db');
  });
});

describe('loadEnv — CORS_ALLOWED_ORIGINS vacío vs ausente (ADR-046, D5)', () => {
  it('un string vacío explícito es una allowlist vacía, sin caer al default de desarrollo', () => {
    const env = loadEnv({ ...baseProdSource, CORS_ALLOWED_ORIGINS: '' });

    expect(env.CORS_ALLOWED_ORIGINS).toEqual([]);
  });

  it('ausente aplica el default de desarrollo (por eso render.yaml lo declara vacío)', () => {
    // baseProdSource no declara CORS_ALLOWED_ORIGINS: la variable está ausente.
    const env = loadEnv(baseProdSource);

    expect(env.CORS_ALLOWED_ORIGINS).toEqual(['http://localhost:5173']);
  });
});

describe('loadEnv — COOKIE_SECURE vía enum, no coerción (ENV-05)', () => {
  it('COOKIE_SECURE ausente aplica el default "false" (boolean false)', () => {
    const env = loadEnv(omit(baseDevSource, 'COOKIE_SECURE'));

    expect(env.COOKIE_SECURE).toBe(false);
  });

  it('"false" parsea a boolean false', () => {
    const env = loadEnv({ ...baseDevSource, COOKIE_SECURE: 'false' });

    expect(env.COOKIE_SECURE).toBe(false);
  });

  it('"true" parsea a boolean true', () => {
    const env = loadEnv({ ...baseDevSource, COOKIE_SECURE: 'true' });

    expect(env.COOKIE_SECURE).toBe(true);
  });

  it('un valor fuera del enum (ej. "yes") lanza en vez de coercionar a truthy', () => {
    expect(() => loadEnv({ ...baseDevSource, COOKIE_SECURE: 'yes' })).toThrow(
      /COOKIE_SECURE/,
    );
  });
});

describe('loadEnv — LOG_LEVEL (ADR-033 slice A)', () => {
  it('ausente aplica el default "info"', () => {
    const env = loadEnv(baseDevSource);

    expect(env.LOG_LEVEL).toBe('info');
  });

  it.each(['fatal', 'error', 'warn', 'info', 'debug', 'trace'])(
    'acepta el nivel válido "%s"',
    (level) => {
      const env = loadEnv({ ...baseDevSource, LOG_LEVEL: level });

      expect(env.LOG_LEVEL).toBe(level);
    },
  );

  it('un valor fuera del enum lanza en vez de aceptarlo silenciosamente', () => {
    expect(() => loadEnv({ ...baseDevSource, LOG_LEVEL: 'verbose' })).toThrow(
      /LOG_LEVEL/,
    );
  });
});

describe('loadEnv — fail-fast, nunca un Env parcial (ENV-01)', () => {
  it('API_KEY ausente lanza antes de boot', () => {
    expect(() => loadEnv(omit(baseDevSource, 'API_KEY'))).toThrow();
  });

  it('API_KEY demasiado corta (<16 chars) lanza antes de boot — el chequeo de longitud vive acá, no por request (ADR-029)', () => {
    expect(() => loadEnv({ ...baseDevSource, API_KEY: 'corta' })).toThrow();
  });

  it('DATABASE_URL ausente lanza antes de boot', () => {
    expect(() => loadEnv(omit(baseDevSource, 'DATABASE_URL'))).toThrow();
  });

  it('PORT malformado (no numérico) lanza', () => {
    expect(() => loadEnv({ ...baseDevSource, PORT: 'not-a-port' })).toThrow();
  });
});

describe('loadEnv — ENCRYPTION_KEY: base64 de 32 bytes exactos (ADR-013)', () => {
  it('acepta una clave base64 válida de 32 bytes y expone el string tal cual', () => {
    const env = loadEnv(baseDevSource);

    expect(env.ENCRYPTION_KEY).toBe(VALID_ENCRYPTION_KEY);
    expect(Buffer.from(env.ENCRYPTION_KEY, 'base64')).toHaveLength(32);
  });

  it('ENCRYPTION_KEY ausente lanza antes de boot (requerida, igual que API_KEY)', () => {
    expect(() => loadEnv(omit(baseDevSource, 'ENCRYPTION_KEY'))).toThrow(
      /ENCRYPTION_KEY/,
    );
  });

  it('rechaza una clave que decodifica a MENOS de 32 bytes', () => {
    const shortKey = Buffer.alloc(16, 1).toString('base64');

    expect(() =>
      loadEnv({ ...baseDevSource, ENCRYPTION_KEY: shortKey }),
    ).toThrow(/ENCRYPTION_KEY/);
  });

  it('rechaza una clave que decodifica a MÁS de 32 bytes', () => {
    const longKey = Buffer.alloc(64, 1).toString('base64');

    expect(() =>
      loadEnv({ ...baseDevSource, ENCRYPTION_KEY: longKey }),
    ).toThrow(/ENCRYPTION_KEY/);
  });

  it('rechaza un string que no es base64 válido', () => {
    expect(() =>
      loadEnv({ ...baseDevSource, ENCRYPTION_KEY: 'no-es-base64-válido!!' }),
    ).toThrow(/ENCRYPTION_KEY/);
  });

  it('producción también exige ENCRYPTION_KEY válida (32 bytes)', () => {
    const env = loadEnv({
      ...baseProdSource,
      ENCRYPTION_KEY: VALID_ENCRYPTION_KEY,
    });

    expect(env.ENCRYPTION_KEY).toBe(VALID_ENCRYPTION_KEY);
  });
});

describe('loadEnv — GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET/GOOGLE_REDIRECT_URI (auth-google-login, ADR-029, design §8)', () => {
  const GOOGLE_CALLBACK_PATH = '/api/auth/google/callback';
  const DEFAULT_LOCAL_REDIRECT_URI = `http://localhost:5173${GOOGLE_CALLBACK_PATH}`;
  const PROD_REDIRECT_URI = `https://app.moneydiary.cl${GOOGLE_CALLBACK_PATH}`;

  it('ambas credenciales presentes → el schema acepta', () => {
    const env = loadEnv({
      ...baseDevSource,
      GOOGLE_CLIENT_ID: 'client-id-123',
      GOOGLE_CLIENT_SECRET: 'client-secret-abc',
    });

    expect(env.GOOGLE_CLIENT_ID).toBe('client-id-123');
    expect(env.GOOGLE_CLIENT_SECRET).toBe('client-secret-abc');
  });

  it('ninguna credencial presente → el schema acepta (feature apagada)', () => {
    const env = loadEnv(baseDevSource);

    expect(env.GOOGLE_CLIENT_ID).toBeUndefined();
    expect(env.GOOGLE_CLIENT_SECRET).toBeUndefined();
    expect(env.GOOGLE_REDIRECT_URI).toBeUndefined();
  });

  it('EXACTAMENTE una credencial presente (solo CLIENT_ID) → boot falla (regla all-or-nothing)', () => {
    expect(() =>
      loadEnv({ ...baseDevSource, GOOGLE_CLIENT_ID: 'client-id-123' }),
    ).toThrow(/GOOGLE_CLIENT_ID|GOOGLE_CLIENT_SECRET/);
  });

  it('EXACTAMENTE una credencial presente (solo CLIENT_SECRET) → boot falla (regla all-or-nothing)', () => {
    expect(() =>
      loadEnv({ ...baseDevSource, GOOGLE_CLIENT_SECRET: 'client-secret-abc' }),
    ).toThrow(/GOOGLE_CLIENT_ID|GOOGLE_CLIENT_SECRET/);
  });

  it('ambas presentes, GOOGLE_REDIRECT_URI ausente, NODE_ENV=production → boot falla', () => {
    expect(() =>
      loadEnv({
        ...baseProdSource,
        GOOGLE_CLIENT_ID: 'client-id-123',
        GOOGLE_CLIENT_SECRET: 'client-secret-abc',
      }),
    ).toThrow(/GOOGLE_REDIRECT_URI/);
  });

  it('ambas presentes, GOOGLE_REDIRECT_URI ausente, NODE_ENV=development → default a http://localhost:5173/api/auth/google/callback', () => {
    const env = loadEnv({
      ...baseDevSource,
      GOOGLE_CLIENT_ID: 'client-id-123',
      GOOGLE_CLIENT_SECRET: 'client-secret-abc',
    });

    expect(env.GOOGLE_REDIRECT_URI).toBe(DEFAULT_LOCAL_REDIRECT_URI);
  });

  it('ambas presentes, GOOGLE_REDIRECT_URI ausente, NODE_ENV=test → default a http://localhost:5173/api/auth/google/callback', () => {
    const env = loadEnv({
      ...baseTestSource,
      GOOGLE_CLIENT_ID: 'client-id-123',
      GOOGLE_CLIENT_SECRET: 'client-secret-abc',
    });

    expect(env.GOOGLE_REDIRECT_URI).toBe(DEFAULT_LOCAL_REDIRECT_URI);
  });

  it('GOOGLE_REDIRECT_URI presente pero con pathname distinto al esperado → boot falla nombrando el pathname configurado Y el esperado', () => {
    expect(() =>
      loadEnv({
        ...baseDevSource,
        GOOGLE_CLIENT_ID: 'client-id-123',
        GOOGLE_CLIENT_SECRET: 'client-secret-abc',
        GOOGLE_REDIRECT_URI: 'http://localhost:5173/auth/callback-incorrecto',
      }),
    ).toThrow(/\/auth\/callback-incorrecto.*\/api\/auth\/google\/callback/s);
  });

  it('GOOGLE_REDIRECT_URI no-https en producción → boot falla', () => {
    expect(() =>
      loadEnv({
        ...baseProdSource,
        GOOGLE_CLIENT_ID: 'client-id-123',
        GOOGLE_CLIENT_SECRET: 'client-secret-abc',
        GOOGLE_REDIRECT_URI: `http://app.moneydiary.cl${GOOGLE_CALLBACK_PATH}`,
      }),
    ).toThrow(/GOOGLE_REDIRECT_URI|https/);
  });

  it('GOOGLE_REDIRECT_URI https válido con el pathname correcto en producción → boot acepta', () => {
    const env = loadEnv({
      ...baseProdSource,
      GOOGLE_CLIENT_ID: 'client-id-123',
      GOOGLE_CLIENT_SECRET: 'client-secret-abc',
      GOOGLE_REDIRECT_URI: PROD_REDIRECT_URI,
    });

    expect(env.GOOGLE_REDIRECT_URI).toBe(PROD_REDIRECT_URI);
  });

  it('GOOGLE_REDIRECT_URI malformada (no es una URL absoluta válida) en development → boot falla con mensaje accionable, nunca un TypeError crudo (4R C1)', () => {
    let captured: unknown;
    try {
      loadEnv({
        ...baseDevSource,
        GOOGLE_CLIENT_ID: 'client-id-123',
        GOOGLE_CLIENT_SECRET: 'client-secret-abc',
        GOOGLE_REDIRECT_URI: 'not-a-url',
      });
    } catch (error) {
      captured = error;
    }

    expect(captured).toBeInstanceOf(Error);
    expect(captured).not.toBeInstanceOf(TypeError);
    expect((captured as Error).message).toMatch(
      /Configuración de entorno inválida/,
    );
    expect((captured as Error).message).toMatch(/GOOGLE_REDIRECT_URI/);
  });

  it('GOOGLE_REDIRECT_URI malformada en producción → boot falla con mensaje accionable, nunca un TypeError crudo (4R C1)', () => {
    let captured: unknown;
    try {
      loadEnv({
        ...baseProdSource,
        GOOGLE_CLIENT_ID: 'client-id-123',
        GOOGLE_CLIENT_SECRET: 'client-secret-abc',
        GOOGLE_REDIRECT_URI: 'not-a-url',
      });
    } catch (error) {
      captured = error;
    }

    expect(captured).toBeInstanceOf(Error);
    expect(captured).not.toBeInstanceOf(TypeError);
    expect((captured as Error).message).toMatch(
      /Configuración de entorno inválida/,
    );
    expect((captured as Error).message).toMatch(/GOOGLE_REDIRECT_URI/);
  });

  it('GOOGLE_REDIRECT_URI="" (presente pero vacía) con credenciales en development → boot falla, NO recibe el default local (solo aplica cuando la var está ausente) (4R C1)', () => {
    let captured: unknown;
    try {
      loadEnv({
        ...baseDevSource,
        GOOGLE_CLIENT_ID: 'client-id-123',
        GOOGLE_CLIENT_SECRET: 'client-secret-abc',
        GOOGLE_REDIRECT_URI: '',
      });
    } catch (error) {
      captured = error;
    }

    expect(captured).toBeInstanceOf(Error);
    expect(captured).not.toBeInstanceOf(TypeError);
    expect((captured as Error).message).toMatch(
      /Configuración de entorno inválida/,
    );
    expect((captured as Error).message).toMatch(/GOOGLE_REDIRECT_URI/);
  });

  it('GOOGLE_REDIRECT_URI="" (presente pero vacía) con credenciales en producción → boot falla con mensaje accionable, nunca un TypeError crudo (4R C1)', () => {
    let captured: unknown;
    try {
      loadEnv({
        ...baseProdSource,
        GOOGLE_CLIENT_ID: 'client-id-123',
        GOOGLE_CLIENT_SECRET: 'client-secret-abc',
        GOOGLE_REDIRECT_URI: '',
      });
    } catch (error) {
      captured = error;
    }

    expect(captured).toBeInstanceOf(Error);
    expect(captured).not.toBeInstanceOf(TypeError);
    expect((captured as Error).message).toMatch(
      /Configuración de entorno inválida/,
    );
    expect((captured as Error).message).toMatch(/GOOGLE_REDIRECT_URI/);
  });

  it('AUTH-16: el gate de activación sigue siendo SOLO las dos credenciales — GOOGLE_REDIRECT_URI nunca es un tercer switch', () => {
    const conCredenciales = loadEnv({
      ...baseDevSource,
      GOOGLE_CLIENT_ID: 'client-id-123',
      GOOGLE_CLIENT_SECRET: 'client-secret-abc',
    });
    const sinCredenciales = loadEnv(baseDevSource);

    expect(
      conCredenciales.GOOGLE_CLIENT_ID !== undefined &&
        conCredenciales.GOOGLE_CLIENT_SECRET !== undefined,
    ).toBe(true);
    expect(
      sinCredenciales.GOOGLE_CLIENT_ID !== undefined &&
        sinCredenciales.GOOGLE_CLIENT_SECRET !== undefined,
    ).toBe(false);
  });
});

describe('loadEnv — GOOGLE_CLIENT_ID_ANDROID (auth-google-login-mobile, ADR-035, design §7)', () => {
  const VALID_ANDROID_CLIENT_ID = '123-abc.apps.googleusercontent.com';

  it('ausente → el schema acepta, feature apagada, sin error en ningún ambiente', () => {
    const dev = loadEnv(baseDevSource);
    const prod = loadEnv(baseProdSource);

    expect(dev.GOOGLE_CLIENT_ID_ANDROID).toBeUndefined();
    expect(prod.GOOGLE_CLIENT_ID_ANDROID).toBeUndefined();
  });

  it('presente y termina en .apps.googleusercontent.com → el schema acepta', () => {
    const env = loadEnv({
      ...baseDevSource,
      GOOGLE_CLIENT_ID_ANDROID: VALID_ANDROID_CLIENT_ID,
    });

    expect(env.GOOGLE_CLIENT_ID_ANDROID).toBe(VALID_ANDROID_CLIENT_ID);
  });

  it('presente con sufijo incorrecto (p. ej. un client secret pegado por error) → boot falla', () => {
    expect(() =>
      loadEnv({
        ...baseDevSource,
        GOOGLE_CLIENT_ID_ANDROID: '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error',
      }),
    ).toThrow(/GOOGLE_CLIENT_ID_ANDROID/);
  });

  it('sufijo incorrecto → el mensaje de error NUNCA incluye el valor pegado (puede ser un secret; no filtrarlo a logs)', () => {
    const secretPegado = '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error';
    let error: Error | undefined;

    try {
      loadEnv({ ...baseDevSource, GOOGLE_CLIENT_ID_ANDROID: secretPegado });
    } catch (e) {
      error = e as Error;
    }

    expect(error).toBeDefined();
    expect(error?.message).not.toContain(secretPegado);
  });

  it('presente pero vacío ("" ) → boot falla (min(1) rechaza el string vacío antes del refine de formato)', () => {
    expect(() =>
      loadEnv({ ...baseDevSource, GOOGLE_CLIENT_ID_ANDROID: '' }),
    ).toThrow(/GOOGLE_CLIENT_ID_ANDROID/);
  });

  it('presente pero solo espacios en blanco → boot falla (evita una audiencia vacía/no-identificable en el verificador, carry-over 4R A1)', () => {
    expect(() =>
      loadEnv({ ...baseDevSource, GOOGLE_CLIENT_ID_ANDROID: '   ' }),
    ).toThrow(/GOOGLE_CLIENT_ID_ANDROID/);
  });

  it('igual a GOOGLE_CLIENT_ID (copy-paste del client web) → boot falla (guard de ensanchamiento silencioso de audiencia, design §7 punto 3)', () => {
    expect(() =>
      loadEnv({
        ...baseDevSource,
        GOOGLE_CLIENT_ID: VALID_ANDROID_CLIENT_ID,
        GOOGLE_CLIENT_SECRET: 'client-secret-abc',
        GOOGLE_CLIENT_ID_ANDROID: VALID_ANDROID_CLIENT_ID,
      }),
    ).toThrow(/GOOGLE_CLIENT_ID_ANDROID/);
  });

  it('las 4 combinaciones web × mobile on/off son válidas y se computan de forma independiente (design §7 punto 4)', () => {
    const ningunoActivo = loadEnv(baseDevSource);
    const soloWeb = loadEnv({
      ...baseDevSource,
      GOOGLE_CLIENT_ID: 'client-id-web',
      GOOGLE_CLIENT_SECRET: 'client-secret-web',
    });
    const soloMobile = loadEnv({
      ...baseDevSource,
      GOOGLE_CLIENT_ID_ANDROID: VALID_ANDROID_CLIENT_ID,
    });
    const ambosActivos = loadEnv({
      ...baseDevSource,
      GOOGLE_CLIENT_ID: 'client-id-web',
      GOOGLE_CLIENT_SECRET: 'client-secret-web',
      GOOGLE_CLIENT_ID_ANDROID: VALID_ANDROID_CLIENT_ID,
    });

    expect(ningunoActivo.GOOGLE_CLIENT_ID).toBeUndefined();
    expect(ningunoActivo.GOOGLE_CLIENT_ID_ANDROID).toBeUndefined();
    expect(soloWeb.GOOGLE_CLIENT_ID).toBe('client-id-web');
    expect(soloWeb.GOOGLE_CLIENT_ID_ANDROID).toBeUndefined();
    expect(soloMobile.GOOGLE_CLIENT_ID).toBeUndefined();
    expect(soloMobile.GOOGLE_CLIENT_ID_ANDROID).toBe(VALID_ANDROID_CLIENT_ID);
    expect(ambosActivos.GOOGLE_CLIENT_ID).toBe('client-id-web');
    expect(ambosActivos.GOOGLE_CLIENT_ID_ANDROID).toBe(VALID_ANDROID_CLIENT_ID);
  });

  it('producción con el feature mobile apagado es un boot válido (no existe una regla production-only para esta var)', () => {
    const env = loadEnv(baseProdSource);

    expect(env.GOOGLE_CLIENT_ID_ANDROID).toBeUndefined();
    expect(env.NODE_ENV).toBe('production');
  });

  it('producción con GOOGLE_CLIENT_ID_ANDROID válido → boot acepta (sin dependencia del par web)', () => {
    const env = loadEnv({
      ...baseProdSource,
      GOOGLE_CLIENT_ID_ANDROID: VALID_ANDROID_CLIENT_ID,
    });

    expect(env.GOOGLE_CLIENT_ID_ANDROID).toBe(VALID_ANDROID_CLIENT_ID);
  });
});

describe('loadEnv — coerción de rate-limit falla cerrado (ENV-01)', () => {
  it('un valor no numérico rechaza', () => {
    expect(() =>
      loadEnv({ ...baseDevSource, LOGIN_RATELIMIT_MAX_EMAIL: 'abc' }),
    ).toThrow();
  });

  it('un string vacío coerciona a 0 y rechaza por no-positivo', () => {
    expect(() =>
      loadEnv({ ...baseDevSource, LOGIN_RATELIMIT_MAX_IP: '' }),
    ).toThrow();
  });

  it('un número negativo rechaza (.positive())', () => {
    expect(() =>
      loadEnv({ ...baseDevSource, LOGIN_RATELIMIT_MAX_EMAIL: '-5' }),
    ).toThrow();
  });

  it('un override válido no-default parsea a los 3 valores exactos (round-trip)', () => {
    const env = loadEnv({
      ...baseDevSource,
      LOGIN_RATELIMIT_MAX_EMAIL: '10',
      LOGIN_RATELIMIT_MAX_IP: '40',
      LOGIN_RATELIMIT_WINDOW_MS: '600000',
    });

    expect(env.LOGIN_RATELIMIT_MAX_EMAIL).toBe(10);
    expect(env.LOGIN_RATELIMIT_MAX_IP).toBe(40);
    expect(env.LOGIN_RATELIMIT_WINDOW_MS).toBe(600000);
  });
});

describe('loadEnv — GOOGLE_CLIENT_ID_IOS (login mobile iOS, ADR-035)', () => {
  const VALID_IOS_CLIENT_ID = '456-def.apps.googleusercontent.com';
  const VALID_ANDROID_CLIENT_ID = '123-abc.apps.googleusercontent.com';

  it('ausente → el schema acepta, sin error en ningún ambiente', () => {
    expect(loadEnv(baseDevSource).GOOGLE_CLIENT_ID_IOS).toBeUndefined();
    expect(loadEnv(baseProdSource).GOOGLE_CLIENT_ID_IOS).toBeUndefined();
  });

  it('presente y con el sufijo de Google → el schema acepta, sin depender de Android ni del par web', () => {
    const env = loadEnv({
      ...baseProdSource,
      GOOGLE_CLIENT_ID_IOS: VALID_IOS_CLIENT_ID,
    });

    expect(env.GOOGLE_CLIENT_ID_IOS).toBe(VALID_IOS_CLIENT_ID);
    expect(env.GOOGLE_CLIENT_ID_ANDROID).toBeUndefined();
  });

  it('Android e iOS pueden estar presentes a la vez', () => {
    const env = loadEnv({
      ...baseDevSource,
      GOOGLE_CLIENT_ID_ANDROID: VALID_ANDROID_CLIENT_ID,
      GOOGLE_CLIENT_ID_IOS: VALID_IOS_CLIENT_ID,
    });

    expect(env.GOOGLE_CLIENT_ID_ANDROID).toBe(VALID_ANDROID_CLIENT_ID);
    expect(env.GOOGLE_CLIENT_ID_IOS).toBe(VALID_IOS_CLIENT_ID);
  });

  it.each(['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error', '', '   '])(
    'valor inválido %j → boot falla nombrando la variable',
    (valor) => {
      expect(() =>
        loadEnv({ ...baseDevSource, GOOGLE_CLIENT_ID_IOS: valor }),
      ).toThrow(/GOOGLE_CLIENT_ID_IOS/);
    },
  );

  it('sufijo incorrecto → el mensaje de error NUNCA incluye el valor pegado', () => {
    const secretPegado = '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error';
    let error: Error | undefined;

    try {
      loadEnv({ ...baseDevSource, GOOGLE_CLIENT_ID_IOS: secretPegado });
    } catch (e) {
      error = e as Error;
    }

    expect(error).toBeDefined();
    expect(error!.message).not.toContain(secretPegado);
  });

  it('igual a GOOGLE_CLIENT_ID (copy-paste del client web) → boot falla', () => {
    expect(() =>
      loadEnv({
        ...baseDevSource,
        GOOGLE_CLIENT_ID: VALID_IOS_CLIENT_ID,
        GOOGLE_CLIENT_SECRET: 'client-secret-abc',
        GOOGLE_CLIENT_ID_IOS: VALID_IOS_CLIENT_ID,
      }),
    ).toThrow(/GOOGLE_CLIENT_ID_IOS/);
  });
});

describe('loadEnv — APPLE_BUNDLE_ID (Sign in with Apple, plan phase 5 T3)', () => {
  it('ausente → el schema acepta (feature apagada), en cualquier ambiente', () => {
    expect(loadEnv(baseDevSource).APPLE_BUNDLE_ID).toBeUndefined();
    expect(loadEnv(baseProdSource).APPLE_BUNDLE_ID).toBeUndefined();
  });

  it.each(['cl.mirach.app', 'com.example.My-App', 'cl.mirach.app.beta'])(
    'bundle ID %j → acepta',
    (valor) => {
      expect(
        loadEnv({ ...baseProdSource, APPLE_BUNDLE_ID: valor }).APPLE_BUNDLE_ID,
      ).toBe(valor);
    },
  );

  it.each([
    '',
    '   ',
    'sin-puntos',
    'cl.mirach app',
    'cl..mirach',
    '.cl.mirach',
    'cl.mirach.',
    '123-abc.apps.googleusercontent.com',
    'https://appleid.apple.com',
  ])('valor inválido %j → boot falla nombrando la variable', (valor) => {
    expect(() => loadEnv({ ...baseDevSource, APPLE_BUNDLE_ID: valor })).toThrow(
      /APPLE_BUNDLE_ID/,
    );
  });

  it('un valor inválido no se interpola en el mensaje de error', () => {
    let error: Error | undefined;

    try {
      loadEnv({ ...baseDevSource, APPLE_BUNDLE_ID: 'secreto-pegado XYZ789' });
    } catch (e) {
      error = e as Error;
    }

    expect(error).toBeDefined();
    expect(error!.message).not.toContain('secreto-pegado XYZ789');
  });
});

describe('loadEnv — credenciales de la API REST de Apple (plan phase 5 T4)', () => {
  const CLAVES = [
    'APPLE_TEAM_ID',
    'APPLE_KEY_ID',
    'APPLE_PRIVATE_KEY',
  ] as const;

  it('ausentes → el API arranca (intercambio y revocación apagados), en cualquier ambiente', () => {
    for (const source of [baseDevSource, baseProdSource]) {
      const env = loadEnv(source);
      for (const clave of CLAVES) {
        expect(env[clave]).toBeUndefined();
      }
    }
  });

  it('presentes → se pasan tal cual (el PEM no se valida en el schema)', () => {
    const env = loadEnv({
      ...baseProdSource,
      APPLE_TEAM_ID: 'TEAM123456',
      APPLE_KEY_ID: 'KEY1234567',
      APPLE_PRIVATE_KEY:
        '-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----',
    });

    expect(env.APPLE_TEAM_ID).toBe('TEAM123456');
    expect(env.APPLE_KEY_ID).toBe('KEY1234567');
    expect(env.APPLE_PRIVATE_KEY).toContain('BEGIN PRIVATE KEY');
  });
});

describe('loadEnv — REVIEW_LOGIN_EMAIL (App Review account, ADR-051)', () => {
  it('ausente → undefined (password login apagado), en cualquier ambiente', () => {
    expect(loadEnv(baseDevSource).REVIEW_LOGIN_EMAIL).toBeUndefined();
    expect(loadEnv(baseProdSource).REVIEW_LOGIN_EMAIL).toBeUndefined();
  });

  it('un email válido se acepta', () => {
    expect(
      loadEnv({ ...baseProdSource, REVIEW_LOGIN_EMAIL: 'review@example.com' })
        .REVIEW_LOGIN_EMAIL,
    ).toBe('review@example.com');
  });

  it('un valor vacío o solo blancos equivale a ausente (Render permite dejarlo en blanco)', () => {
    expect(
      loadEnv({ ...baseDevSource, REVIEW_LOGIN_EMAIL: '  ' })
        .REVIEW_LOGIN_EMAIL,
    ).toBeUndefined();
  });

  it.each(['no-es-un-email', 'a@b', 'dos@@example.com'])(
    'valor inválido %j → boot falla nombrando la variable',
    (valor) => {
      expect(() =>
        loadEnv({ ...baseDevSource, REVIEW_LOGIN_EMAIL: valor }),
      ).toThrow(/REVIEW_LOGIN_EMAIL/);
    },
  );
});

describe('loadEnv — configuración remota de las apps (GET /api/config, ADR-005 §4.5)', () => {
  it('aplica los defaults: nadie forzado a actualizar, plan gratis PLA-01, sin flags', () => {
    const env = loadEnv(baseDevSource);

    expect(env.APP_MIN_VERSION_IOS).toBe('0.0.0');
    expect(env.APP_MIN_VERSION_ANDROID).toBe('0.0.0');
    expect(env.FREE_PLAN_MAX_BANKS).toBe(2);
    expect(env.FREE_PLAN_VISIBLE_MONTHS).toBe(3);
    expect(env.APP_FLAGS).toEqual([]);
  });

  it('parsea overrides válidos', () => {
    const env = loadEnv({
      ...baseDevSource,
      APP_MIN_VERSION_IOS: '1.10.0',
      APP_MIN_VERSION_ANDROID: '2.0.3',
      FREE_PLAN_MAX_BANKS: '3',
      FREE_PLAN_VISIBLE_MONTHS: '12',
      APP_FLAGS: ' nuevoResumen , importarPdf,, ',
    });

    expect(env.APP_MIN_VERSION_IOS).toBe('1.10.0');
    expect(env.APP_MIN_VERSION_ANDROID).toBe('2.0.3');
    expect(env.FREE_PLAN_MAX_BANKS).toBe(3);
    expect(env.FREE_PLAN_VISIBLE_MONTHS).toBe(12);
    expect(env.APP_FLAGS).toEqual(['nuevoResumen', 'importarPdf']);
  });

  it.each([
    ['APP_MIN_VERSION_IOS', '1.2'],
    ['APP_MIN_VERSION_ANDROID', 'v2.0.0'],
    ['FREE_PLAN_MAX_BANKS', '0'],
    ['FREE_PLAN_MAX_BANKS', 'dos'],
    ['FREE_PLAN_VISIBLE_MONTHS', '0'],
    ['FREE_PLAN_VISIBLE_MONTHS', '-3'],
    ['FREE_PLAN_VISIBLE_MONTHS', '1.5'],
    ['FREE_PLAN_VISIBLE_MONTHS', 'tres'],
    ['APP_FLAGS', 'nuevo-resumen'],
    ['APP_FLAGS', 'ok,Mayuscula'],
  ])('%s=%j hace fallar el boot', (key, value) => {
    expect(() => loadEnv({ ...baseDevSource, [key]: value })).toThrow(key);
  });
});

describe('loadEnv — cobro de Plus y webhook de RevenueCat (ADR-012, ADR-015)', () => {
  it('sin variables: el cobro no está activo, la prueba dura 30 días y el webhook queda apagado', () => {
    const env = loadEnv(baseDevSource);

    expect(env.PLUS_BILLING_STARTS_AT).toBeUndefined();
    expect(env.PLUS_TRIAL_DAYS).toBe(30);
    expect(env.REVENUECAT_WEBHOOK_SECRET).toBeUndefined();
    expect(env.REVENUECAT_FUNDADOR_PRODUCT_ID).toBeUndefined();
    expect(env.REVENUECAT_API_KEY).toBeUndefined();
    expect(env.REVENUECAT_PROJECT_ID).toBeUndefined();
  });

  it('la clave y el proyecto de la reconciliación son opcionales y se recortan', () => {
    const env = loadEnv({
      ...baseDevSource,
      REVENUECAT_API_KEY: ' sk_abc ',
      REVENUECAT_PROJECT_ID: ' proj1 ',
    });

    expect(env.REVENUECAT_API_KEY).toBe('sk_abc');
    expect(env.REVENUECAT_PROJECT_ID).toBe('proj1');
  });

  it('parsea la fecha de activación con su zona y los demás valores', () => {
    const env = loadEnv({
      ...baseDevSource,
      PLUS_BILLING_STARTS_AT: ' 2027-01-15T00:00:00-03:00 ',
      PLUS_TRIAL_DAYS: '0',
      REVENUECAT_WEBHOOK_SECRET: ` ${'s'.repeat(32)} `,
      REVENUECAT_FUNDADOR_PRODUCT_ID: ' plus_fundador ',
    });

    expect(env.PLUS_BILLING_STARTS_AT).toEqual(
      new Date('2027-01-15T03:00:00.000Z'),
    );
    expect(env.PLUS_TRIAL_DAYS).toBe(0);
    expect(env.REVENUECAT_WEBHOOK_SECRET).toBe('s'.repeat(32));
    expect(env.REVENUECAT_FUNDADOR_PRODUCT_ID).toBe('plus_fundador');
  });

  it.each([
    'PLUS_BILLING_STARTS_AT',
    'REVENUECAT_WEBHOOK_SECRET',
    'REVENUECAT_FUNDADOR_PRODUCT_ID',
  ])('%s en blanco es lo mismo que ausente', (key) => {
    const env = loadEnv({ ...baseDevSource, [key]: '   ' });

    expect(env[key as keyof typeof env]).toBeUndefined();
  });

  it.each([
    ['PLUS_BILLING_STARTS_AT', '2027-01-15'],
    ['PLUS_BILLING_STARTS_AT', '2027-01-15T00:00:00'],
    ['PLUS_BILLING_STARTS_AT', 'mañana'],
    ['PLUS_TRIAL_DAYS', '-1'],
    ['PLUS_TRIAL_DAYS', '366'],
    ['PLUS_TRIAL_DAYS', '7.5'],
    ['REVENUECAT_WEBHOOK_SECRET', 's'.repeat(31)],
  ])('%s=%j hace fallar el boot', (key, value) => {
    expect(() => loadEnv({ ...baseDevSource, [key]: value })).toThrow(key);
  });
});
