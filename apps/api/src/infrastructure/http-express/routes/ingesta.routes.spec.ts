import express, { type Express } from 'express';
import request from 'supertest';
import { ConsentimientoCartolasRequeridoError } from '../../../domain/errors/consentimiento-cartolas-requerido.error';
import type { VerificarConsentimientoCartolasUseCase } from '../../../application/use-cases/consentimientos.use-case';
import { registrarIngestas } from './ingesta.routes';
import { errorMiddleware } from '../middleware/error.middleware';
import { Result } from '../../../shared/result';
import { ExtensionNoPermitidaError } from '../../../domain/errors/extension-no-permitida.error';
import { PersistenciaFallidaError } from '../../../domain/errors/persistencia-fallida.error';
import { CategorizacionFallidaError } from '../../../domain/errors/categorizacion-fallida.error';
import { RowIndexFueraDeRangoError } from '../../../domain/errors/row-index-fuera-de-rango.error';
import { CategoriaFueraDeCatalogoError } from '../../../domain/errors/categoria-fuera-de-catalogo.error';
import { IngestaNoEncontradaError } from '../../../domain/errors/ingesta-no-encontrada.error';
import { PdfProtegidoError } from '../../../domain/errors/pdf-protegido.error';
import { SinMovimientosError } from '../../../domain/errors/sin-movimientos.error';
import { CatalogoIncompletoError } from '../../../domain/errors/catalogo-incompleto.error';
import { Bucket } from '../../../domain/value-objects/bucket';
import type { EliminarIngestaUseCase } from '../../../application/use-cases/eliminar-ingesta.use-case';
import type { ListarIngestasUseCase } from '../../../application/use-cases/listar-ingestas.use-case';
import type { ObtenerIngestaUseCase } from '../../../application/use-cases/obtener-ingesta.use-case';
import type { PreviewIngestaUseCase } from '../../../application/use-cases/preview-ingesta.use-case';
import type { CommitIngestaUseCase } from '../../../application/use-cases/commit-ingesta.use-case';
import { BancoConocido } from '../../../domain/value-objects/nombre-banco';
import { TipoCuentaConocido } from '../../../domain/value-objects/tipo-cuenta';

/**
 * Port del IngestaController: upload multipart (multer) → MulterFileReaderAdapter
 * → caso de uso → Result→HTTP.
 * Errores de validación del archivo → 400; fallo de infra (persistencia) → 500.
 *
 * US-018 (T1.11): `registrarIngestas` ahora toma un deps object con 3 use
 * cases (design.md §6.1) — este spec cubre preview, commit, GET y DELETE.
 */
type EliminarDoble = Pick<EliminarIngestaUseCase, 'execute'>;
type ListarDoble = Pick<ListarIngestasUseCase, 'execute'>;
type ObtenerDoble = Pick<ObtenerIngestaUseCase, 'execute'>;
type PreviewDoble = Pick<PreviewIngestaUseCase, 'execute'>;
type CommitDoble = Pick<CommitIngestaUseCase, 'execute'>;

function probeApp(deps: {
  eliminarIngesta?: EliminarDoble;
  listarIngestas?: ListarDoble;
  obtenerIngesta?: ObtenerDoble;
  previewIngesta?: PreviewDoble;
  commitIngesta?: CommitDoble;
  verificarConsentimientoCartolas?: { execute: ReturnType<typeof vi.fn> };
}): Express {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  router.use((req, _res, next) => {
    req.userId = 'user-x';
    next();
  });
  registrarIngestas(router, {
    eliminarIngesta: (deps.eliminarIngesta ?? {
      execute: vi.fn(),
    }) as EliminarIngestaUseCase,
    listarIngestas: (deps.listarIngestas ?? {
      execute: vi.fn(),
    }) as ListarIngestasUseCase,
    obtenerIngesta: (deps.obtenerIngesta ?? {
      execute: vi.fn(),
    }) as ObtenerIngestaUseCase,
    previewIngesta: (deps.previewIngesta ?? {
      execute: vi.fn(),
    }) as PreviewIngestaUseCase,
    commitIngesta: (deps.commitIngesta ?? {
      execute: vi.fn(),
    }) as CommitIngestaUseCase,
    verificarConsentimientoCartolas: (deps.verificarConsentimientoCartolas ?? {
      execute: vi.fn().mockResolvedValue(Result.ok(undefined)),
    }) as unknown as VerificarConsentimientoCartolasUseCase,
  });
  app.use('/api', router);
  app.use(errorMiddleware);
  return app;
}

describe('registrarIngestas — consentimiento de cartolas (#112)', () => {
  const RUTAS = ['/api/ingestas/preview', '/api/ingestas/commit'];

  it.each(RUTAS)('%s responde 409 sin llegar al caso de uso', async (ruta) => {
    const verificar = {
      execute: vi
        .fn()
        .mockResolvedValue(
          Result.fail(new ConsentimientoCartolasRequeridoError()),
        ),
    };
    const uc = { execute: vi.fn() };

    const res = await request(
      probeApp({
        verificarConsentimientoCartolas: verificar,
        previewIngesta: uc,
        commitIngesta: uc,
      }),
    )
      .post(ruta)
      .attach('file', Buffer.from('x'), 'cartola.xlsx');

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('CONSENTIMIENTO_CARTOLAS_REQUERIDO');
    expect(verificar.execute).toHaveBeenCalledWith({ userId: 'user-x' });
    expect(uc.execute).not.toHaveBeenCalled();
  });

  it('si la verificación se cae, responde 500 y no importa', async () => {
    const uc = { execute: vi.fn() };

    const res = await request(
      probeApp({
        verificarConsentimientoCartolas: {
          execute: vi.fn().mockRejectedValue(new Error('bd caída')),
        },
        previewIngesta: uc,
      }),
    )
      .post('/api/ingestas/preview')
      .attach('file', Buffer.from('x'), 'cartola.xlsx');

    expect(res.status).toBe(500);
    expect(uc.execute).not.toHaveBeenCalled();
  });
});

describe('registrarIngestas — POST /api/ingestas (retired, #115)', () => {
  it('404: the one-step upload is gone and no pipeline runs', async () => {
    const uc = { execute: vi.fn() };

    const res = await request(
      probeApp({ previewIngesta: uc, commitIngesta: uc }),
    )
      .post('/api/ingestas')
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(res.status).toBe(404);
    expect(uc.execute).not.toHaveBeenCalled();
  });
});

describe('registrarIngestas — GET /api/ingestas', () => {
  it('T1.11a: 200 con { ingestas: [...] } — llama al use case con el userId', async () => {
    const fecha = new Date('2026-07-15T00:00:00.000Z');
    const uc = {
      execute: vi.fn().mockResolvedValue([
        {
          id: 'ing-1',
          banco: 'BCI',
          nombreArchivo: 'movimientos.xlsx',
          fecha,
          estado: 'exitoso',
          totalTransacciones: 10,
          motivoFallo: null,
        },
      ]),
    };
    const res = await request(probeApp({ listarIngestas: uc })).get(
      '/api/ingestas',
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ingestas: [
        {
          id: 'ing-1',
          banco: 'BCI',
          nombreArchivo: 'movimientos.xlsx',
          fecha: fecha.toISOString(),
          estado: 'exitoso',
          totalTransacciones: 10,
          motivoFallo: null,
        },
      ],
    });
    expect(uc.execute).toHaveBeenCalledWith('user-x');
  });

  it('T1.11b: 200 con { ingestas: [] } cuando el usuario no tiene ingestas', async () => {
    const uc = { execute: vi.fn().mockResolvedValue([]) };
    const res = await request(probeApp({ listarIngestas: uc })).get(
      '/api/ingestas',
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ingestas: [] });
  });

  it('T1.11c: 500 ante error inesperado (rejection → error middleware)', async () => {
    const uc = { execute: vi.fn().mockRejectedValue(new Error('DB caída')) };
    const res = await request(probeApp({ listarIngestas: uc })).get(
      '/api/ingestas',
    );

    expect(res.status).toBe(500);
  });
});

describe('registrarIngestas — GET /api/ingestas/:id (#143)', () => {
  it('200 with the import, the summary (money as strings) and its movements', async () => {
    const fecha = new Date('2026-12-01T10:00:00.000Z');
    const uc = {
      execute: vi.fn().mockResolvedValue(
        Result.ok({
          ingesta: {
            id: 'ing-1',
            banco: 'BCI',
            nombreArchivo: 'cartola.xlsx',
            estado: 'PROCESADA',
            motivoFallo: null,
            fecha,
            totalTransacciones: 1,
          },
          resumen: {
            desde: new Date('2026-11-03T00:00:00.000Z'),
            hasta: new Date('2026-11-03T00:00:00.000Z'),
            totalCargos: 9_007_199_254_740_993n,
            totalAbonos: 0n,
          },
          transacciones: [
            {
              id: 'tx-1',
              fecha: new Date('2026-11-03T00:00:00.000Z'),
              descripcion: 'Supermercado',
              cargo: 9_007_199_254_740_993n,
              abono: 0n,
              banco: 'BCI',
              tipoCuenta: 'Cuenta Corriente',
              numeroCuenta: '123',
              bucket: 'Necesidades',
              categoria: { id: 'cat-1', nombre: 'Supermercado' },
              ignorado: false,
              sobregiro: false,
              traspaso: false,
            },
          ],
        }),
      ),
    };

    const res = await request(probeApp({ obtenerIngesta: uc })).get(
      '/api/ingestas/ing-1',
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ingesta: {
        id: 'ing-1',
        banco: 'BCI',
        nombreArchivo: 'cartola.xlsx',
        estado: 'PROCESADA',
        motivoFallo: null,
        fecha: fecha.toISOString(),
        totalTransacciones: 1,
      },
      resumen: {
        desde: '2026-11-03T00:00:00.000Z',
        hasta: '2026-11-03T00:00:00.000Z',
        totalCargos: '9007199254740993',
        totalAbonos: '0',
      },
      transacciones: [
        {
          id: 'tx-1',
          fecha: '2026-11-03T00:00:00.000Z',
          descripcion: 'Supermercado',
          cargo: '9007199254740993',
          abono: '0',
          banco: 'BCI',
          tipoCuenta: 'Cuenta Corriente',
          numeroCuenta: '123',
          bucket: 'Necesidades',
          categoria: { id: 'cat-1', nombre: 'Supermercado' },
          ignorado: false,
          sobregiro: false,
          traspaso: false,
        },
      ],
    });
    expect(uc.execute).toHaveBeenCalledWith({
      userId: 'user-x',
      ingestaId: 'ing-1',
    });
  });

  it('a FALLIDA import answers 200 with no period, zero totals and no movements', async () => {
    const uc = {
      execute: vi.fn().mockResolvedValue(
        Result.ok({
          ingesta: {
            id: 'ing-2',
            banco: null,
            nombreArchivo: 'otra.pdf',
            estado: 'FALLIDA',
            motivoFallo: 'Banco no reconocido',
            fecha: new Date('2026-12-01T10:00:00.000Z'),
            totalTransacciones: 0,
          },
          resumen: {
            desde: null,
            hasta: null,
            totalCargos: 0n,
            totalAbonos: 0n,
          },
          transacciones: [],
        }),
      ),
    };

    const res = await request(probeApp({ obtenerIngesta: uc })).get(
      '/api/ingestas/ing-2',
    );

    expect(res.status).toBe(200);
    expect(res.body.resumen).toEqual({
      desde: null,
      hasta: null,
      totalCargos: '0',
      totalAbonos: '0',
    });
    expect(res.body.transacciones).toEqual([]);
    expect(res.body.ingesta.motivoFallo).toBe('Banco no reconocido');
  });

  it('404 with the same body as DELETE when the import is unknown or of another user', async () => {
    const noEncontrada = () => ({
      execute: vi
        .fn()
        .mockResolvedValue(Result.fail(new IngestaNoEncontradaError('ing-x'))),
    });

    const get = await request(probeApp({ obtenerIngesta: noEncontrada() })).get(
      '/api/ingestas/ing-x',
    );
    const del = await request(
      probeApp({ eliminarIngesta: noEncontrada() }),
    ).delete('/api/ingestas/ing-x');

    expect(get.status).toBe(404);
    expect(get.body).toEqual(del.body);
    expect(get.body.message).toBe(
      'La cartola no existe o no pertenece al usuario autenticado.',
    );
  });

  it('500 on an unexpected error (rejection → error middleware)', async () => {
    const uc = { execute: vi.fn().mockRejectedValue(new Error('DB caída')) };
    const res = await request(probeApp({ obtenerIngesta: uc })).get(
      '/api/ingestas/ing-1',
    );

    expect(res.status).toBe(500);
  });
});

describe('registrarIngestas — DELETE /api/ingestas/:id', () => {
  it('T1.11d: 204 sin body cuando el use case retorna Result.ok', async () => {
    const uc = { execute: vi.fn().mockResolvedValue(Result.ok(undefined)) };
    const res = await request(probeApp({ eliminarIngesta: uc })).delete(
      '/api/ingestas/ing-1',
    );

    expect(res.status).toBe(204);
    expect(res.body).toEqual({});
    expect(uc.execute).toHaveBeenCalledWith({
      userId: 'user-x',
      ingestaId: 'ing-1',
    });
  });

  it('T1.11e: 404 cuando el use case retorna IngestaNoEncontradaError (anti-enumeración)', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(Result.fail(new IngestaNoEncontradaError('ing-x'))),
    };
    const res = await request(probeApp({ eliminarIngesta: uc })).delete(
      '/api/ingestas/ing-x',
    );

    expect(res.status).toBe(404);
  });

  it('T1.11f: 500 ante error inesperado (rejection → error middleware)', async () => {
    const uc = { execute: vi.fn().mockRejectedValue(new Error('DB caída')) };
    const res = await request(probeApp({ eliminarIngesta: uc })).delete(
      '/api/ingestas/ing-1',
    );

    expect(res.status).toBe(500);
  });
});

const PREVIEW_OK = {
  banco: {
    banco: BancoConocido.BancoEstado,
    tipoCuenta: TipoCuentaConocido.CuentaRut,
    numeroCuenta: '****',
  },
  // US-057 PR2: new PreviewIngestaResult shape ({ resumen, filas } replaces
  // { estructura, muestra }). Per-row dedup and classification included.
  resumen: {
    totalFilas: 2,
    duplicadosDetectados: 0,
    nuevas: 2,
    clasificacion: {
      ingresos: { cantidad: 0, total: 0n },
      buckets: [],
      desconocidos: 0,
    },
  },
  filas: [],
};

describe('registrarIngestas — POST /api/ingestas/preview (T1.5)', () => {
  it('200 con el PreviewIngestaDto en Result.ok — con userId forwarded (US-057 PR2)', async () => {
    const uc = { execute: vi.fn().mockResolvedValue(Result.ok(PREVIEW_OK)) };
    const res = await request(probeApp({ previewIngesta: uc }))
      .post('/api/ingestas/preview')
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      banco: 'BancoEstado',
      tipoCuenta: 'CuentaRUT',
      numeroCuenta: '****',
      resumen: {
        totalFilas: 2,
        duplicadosDetectados: 0,
        nuevas: 2,
        clasificacion: {
          ingresos: { cantidad: 0, total: '0' },
          buckets: [],
          desconocidos: 0,
        },
      },
      filas: [],
      // Legacy mirror (@deprecated compat shim, removed by US-061).
      estructura: { totalFilasDatos: 2 },
      muestra: [],
    });
    // US-057 PR2: userId is forwarded for per-row dedup scoping (D-06).
    expect(uc.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        fileReader: expect.anything(),
        userId: 'user-x',
      }),
    );
  });

  it('400 ante un error de validación representativo (prueba la reutilización de aHttpError)', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(
          Result.fail(new ExtensionNoPermitidaError('.txt', ['.xlsx', '.pdf'])),
        ),
    };
    const res = await request(probeApp({ previewIngesta: uc }))
      .post('/api/ingestas/preview')
      .attach('file', Buffer.from('x'), 'malo.txt');

    expect(res.status).toBe(400);
    // Regression guard (Phase 12): la mayoría de los errores de preview no
    // trae `code` — el canal ahora pasa por responderErrorTraducido, que debe
    // seguir omitiendo la clave cuando el traductor no la produce.
    expect(res.body.code).toBeUndefined();
  });

  it('400 si no se envía archivo', async () => {
    const uc = { execute: vi.fn() };
    const res = await request(probeApp({ previewIngesta: uc })).post(
      '/api/ingestas/preview',
    );

    expect(res.status).toBe(400);
    expect(uc.execute).not.toHaveBeenCalled();
  });

  it('D-03: 400 + code PDF_PROTEGIDO cuando el PDF requiere password (Slice 3)', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(
          Result.fail(
            new PdfProtegidoError('cartola.pdf', 'requiere-password'),
          ),
        ),
    };
    const res = await request(probeApp({ previewIngesta: uc }))
      .post('/api/ingestas/preview')
      .attach('file', Buffer.from('%PDF-1.4'), 'cartola.pdf');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PDF_PROTEGIDO');
  });

  it('D-03: 400 + code PDF_PASSWORD_INCORRECTA cuando la password es incorrecta', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(
          Result.fail(
            new PdfProtegidoError('cartola.pdf', 'password-incorrecta'),
          ),
        ),
    };
    const res = await request(probeApp({ previewIngesta: uc }))
      .post('/api/ingestas/preview')
      .field('password', 'clave-mala')
      .attach('file', Buffer.from('%PDF-1.4'), 'cartola.pdf');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PDF_PASSWORD_INCORRECTA');
    // D-07 capa 4 / PDF-07: la password enviada nunca aparece en el body serializado.
    expect(JSON.stringify(res.body)).not.toContain('clave-mala');
  });

  // D-09/D-11, tasks.md Phase 21.2 — MERGE-BLOCKING (Trap 3): la misma
  // aHttpError que mapea el one-shot mapea preview — un branch faltante deja
  // caer esto al 500 genérico.
  it('D-08/D-09: 400 + code SIN_MOVIMIENTOS cuando el pipeline normaliza a 0 movimientos', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(
          Result.fail(new SinMovimientosError('cartola.pdf', 'BCI')),
        ),
    };
    const res = await request(probeApp({ previewIngesta: uc }))
      .post('/api/ingestas/preview')
      .attach('file', Buffer.from('%PDF-1.4'), 'cartola.pdf');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('SIN_MOVIMIENTOS');
  });

  // #778 tramo 3/5 — el preview usa el MISMO `aHttpError` que el one-shot:
  // el mismo mapeo 409 + CATALOGO_INCOMPLETO aplica acá.
  it('#778 tramo 3/5: 409 + code CATALOGO_INCOMPLETO cuando el catálogo está disponible pero incompleto', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(
          Result.fail(new CatalogoIncompletoError(Bucket.Deseos)),
        ),
    };
    const res = await request(probeApp({ previewIngesta: uc }))
      .post('/api/ingestas/preview')
      .attach('file', Buffer.from('%PDF-1.4'), 'cartola.pdf');

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('CATALOGO_INCOMPLETO');
  });

  // issue #778 tramo 5a — el preview usa el MISMO `aHttpError`: mismo mapeo
  // 503 + CATALOGO_NO_DISPONIBLE aplica acá.
  it('#778 tramo 5a: 503 + code CATALOGO_NO_DISPONIBLE cuando el catálogo está caído (findAll falla)', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(
          Result.fail(new CategorizacionFallidaError('db caída')),
        ),
    };
    const res = await request(probeApp({ previewIngesta: uc }))
      .post('/api/ingestas/preview')
      .attach('file', Buffer.from('%PDF-1.4'), 'cartola.pdf');

    expect(res.status).toBe(503);
    expect(res.body.code).toBe('CATALOGO_NO_DISPONIBLE');
  });

  it('reenvía req.body.password al PreviewIngestaUseCase (Slice 3)', async () => {
    const uc = { execute: vi.fn().mockResolvedValue(Result.ok(PREVIEW_OK)) };
    await request(probeApp({ previewIngesta: uc }))
      .post('/api/ingestas/preview')
      .field('password', 'mi-clave')
      .attach('file', Buffer.from('%PDF-1.4'), 'cartola.pdf');

    expect(uc.execute).toHaveBeenCalledWith(
      expect.objectContaining({ password: 'mi-clave' }),
    );
  });

  it('sin password ⇒ forwarda undefined, byte-idéntico (PDF-09)', async () => {
    const uc = { execute: vi.fn().mockResolvedValue(Result.ok(PREVIEW_OK)) };
    await request(probeApp({ previewIngesta: uc }))
      .post('/api/ingestas/preview')
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(uc.execute).toHaveBeenCalledWith(
      expect.objectContaining({ password: undefined }),
    );
  });

  it('D-08: 400 si la password excede el cap de longitud, sin llamar al use case', async () => {
    const uc = { execute: vi.fn() };
    const passwordGigante = 'x'.repeat(501);
    const res = await request(probeApp({ previewIngesta: uc }))
      .post('/api/ingestas/preview')
      .field('password', passwordGigante)
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(res.status).toBe(400);
    expect(uc.execute).not.toHaveBeenCalled();
    // Nunca se hace echo del valor recibido, ni siquiera el que excede el cap.
    expect(JSON.stringify(res.body)).not.toContain(passwordGigante);
  });

  it('400 cuando el archivo excede el límite de multer (10 MB)', async () => {
    const uc = { execute: vi.fn() };
    const grande = Buffer.alloc(10 * 1024 * 1024 + 1);
    const res = await request(probeApp({ previewIngesta: uc }))
      .post('/api/ingestas/preview')
      .attach('file', grande, 'grande.xlsx');

    expect(res.status).toBe(400);
    expect(uc.execute).not.toHaveBeenCalled();
  });

  it('500 ante un fallo defensivo (PersistenciaFallidaError)', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(
          Result.fail(
            new PersistenciaFallidaError(
              'fallo inesperado durante la vista previa de ingesta',
            ),
          ),
        ),
    };
    const res = await request(probeApp({ previewIngesta: uc }))
      .post('/api/ingestas/preview')
      .attach('file', Buffer.from('x'), 'cartola.xlsx');

    expect(res.status).toBe(500);
  });
});

const COMMIT_OK = {
  ingestaId: 'ing-commit-1',
  totalTransacciones: 2,
  duplicadosOmitidos: 1,
  transacciones: [
    {
      fecha: new Date('2024-01-15T00:00:00.000Z'),
      descripcion: 'SUPERMERCADO',
      cargo: 50000n,
      abono: 0n,
      bucket: Bucket.Necesidades,
      categoriaId: 'cat-necesidades',
    },
    {
      fecha: new Date('2024-01-15T00:00:00.000Z'),
      descripcion: 'SUELDO',
      cargo: 0n,
      abono: 1500000n,
      bucket: Bucket.Ingreso,
      categoriaId: null,
    },
  ],
};

describe('registrarIngestas — POST /api/ingestas/commit (US-057 PR4)', () => {
  it('201 con el CommitIngestaResponseDto (montos string, bucket serializado)', async () => {
    const uc = { execute: vi.fn().mockResolvedValue(Result.ok(COMMIT_OK)) };
    const res = await request(probeApp({ commitIngesta: uc }))
      .post('/api/ingestas/commit')
      .field(
        'edits',
        JSON.stringify([{ rowIndex: 0, categoriaId: 'cat-necesidades' }]),
      )
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      ingestaId: 'ing-commit-1',
      totalTransacciones: 2,
      duplicadosOmitidos: 1,
      transacciones: [
        {
          fecha: '2024-01-15T00:00:00.000Z',
          descripcion: 'SUPERMERCADO',
          cargo: '50000',
          abono: '0',
          bucket: 'Necesidades',
          categoriaId: 'cat-necesidades',
        },
        {
          fecha: '2024-01-15T00:00:00.000Z',
          descripcion: 'SUELDO',
          cargo: '0',
          abono: '1500000',
          bucket: 'Ingreso',
          categoriaId: null,
        },
      ],
    });
    // El overlay parseado + userId llegan al use case.
    expect(uc.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        fileReader: expect.anything(),
        userId: 'user-x',
        edits: [{ rowIndex: 0, categoriaId: 'cat-necesidades' }],
      }),
    );
  });

  it('201 con edits ausente ⇒ overlay vacío (commit de pura auto-clasificación)', async () => {
    const uc = { execute: vi.fn().mockResolvedValue(Result.ok(COMMIT_OK)) };
    const res = await request(probeApp({ commitIngesta: uc }))
      .post('/api/ingestas/commit')
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(res.status).toBe(201);
    expect(uc.execute).toHaveBeenCalledWith(
      expect.objectContaining({ edits: [] }),
    );
  });

  it('400 si no se envía archivo', async () => {
    const uc = { execute: vi.fn() };
    const res = await request(probeApp({ commitIngesta: uc })).post(
      '/api/ingestas/commit',
    );

    expect(res.status).toBe(400);
    expect(uc.execute).not.toHaveBeenCalled();
  });

  it('400 ante edits con JSON malformado (EdicionesInvalidasError) — no llama al use case', async () => {
    const uc = { execute: vi.fn() };
    const res = await request(probeApp({ commitIngesta: uc }))
      .post('/api/ingestas/commit')
      .field('edits', '{ not valid json')
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('edits');
    expect(uc.execute).not.toHaveBeenCalled();
  });

  it('400 cuando el archivo excede el límite de multer (10 MB)', async () => {
    const uc = { execute: vi.fn() };
    const grande = Buffer.alloc(10 * 1024 * 1024 + 1);
    const res = await request(probeApp({ commitIngesta: uc }))
      .post('/api/ingestas/commit')
      .attach('file', grande, 'grande.xlsx');

    expect(res.status).toBe(400);
    expect(uc.execute).not.toHaveBeenCalled();
  });

  it('400 cuando el campo edits excede el cap de 256 KB (LIMIT_FIELD_SIZE)', async () => {
    const uc = { execute: vi.fn() };
    // Un edits > 256 KB dispara LIMIT_FIELD_SIZE en multer — debe mapear a 400,
    // no caer al error middleware (500). Mensaje fijo, sin echo del payload.
    const editsGrande = 'x'.repeat(256 * 1024 + 1);
    const res = await request(probeApp({ commitIngesta: uc }))
      .post('/api/ingestas/commit')
      .field('edits', editsGrande)
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('256 KB');
    // El mensaje NUNCA debe contener el payload crudo del campo.
    expect(res.body.message).not.toContain(editsGrande);
    expect(uc.execute).not.toHaveBeenCalled();
  });

  it('400 ante RowIndexFueraDeRangoError (mapeo de aCommitHttpError)', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(Result.fail(new RowIndexFueraDeRangoError(99, 2))),
    };
    const res = await request(probeApp({ commitIngesta: uc }))
      .post('/api/ingestas/commit')
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(res.status).toBe(400);
  });

  it('400 ante CategoriaFueraDeCatalogoError (cross-tenant, RNF-SEC-006)', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(
          Result.fail(new CategoriaFueraDeCatalogoError('cat-de-otro')),
        ),
    };
    const res = await request(probeApp({ commitIngesta: uc }))
      .post('/api/ingestas/commit')
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(res.status).toBe(400);
  });

  it('500 ante PersistenciaFallidaError (fallo de infra)', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(
          Result.fail(new PersistenciaFallidaError('DB caída')),
        ),
    };
    const res = await request(probeApp({ commitIngesta: uc }))
      .post('/api/ingestas/commit')
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(res.status).toBe(500);
  });

  // D-09/D-11, tasks.md Phase 21.3 — MERGE-BLOCKING (Trap 3): sin la rama de
  // mapeo en aCommitHttpError, este assert cae al 500 genérico.
  it('D-08/D-09: 400 + code SIN_MOVIMIENTOS cuando el pipeline normaliza a 0 movimientos', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(
          Result.fail(new SinMovimientosError('cartola.xlsx', 'BCI')),
        ),
    };
    const res = await request(probeApp({ commitIngesta: uc }))
      .post('/api/ingestas/commit')
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('SIN_MOVIMIENTOS');
  });

  // #778 tramo 3/5 — mismo mapeo que el one-shot/preview, vía aCommitHttpError.
  it('#778 tramo 3/5: 409 + code CATALOGO_INCOMPLETO cuando el catálogo está disponible pero incompleto', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(
          Result.fail(new CatalogoIncompletoError(Bucket.Deseos)),
        ),
    };
    const res = await request(probeApp({ commitIngesta: uc }))
      .post('/api/ingestas/commit')
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('CATALOGO_INCOMPLETO');
  });

  it('D-03: 400 + code PDF_PROTEGIDO en commit cuando el PDF requiere password (Slice 3)', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(
          Result.fail(
            new PdfProtegidoError('cartola.pdf', 'requiere-password'),
          ),
        ),
    };
    const res = await request(probeApp({ commitIngesta: uc }))
      .post('/api/ingestas/commit')
      .attach('file', Buffer.from('%PDF-1.4'), 'cartola.pdf');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PDF_PROTEGIDO');
  });

  it('D-03: 400 + code PDF_PASSWORD_INCORRECTA en commit (Slice 3)', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(
          Result.fail(
            new PdfProtegidoError('cartola.pdf', 'password-incorrecta'),
          ),
        ),
    };
    const res = await request(probeApp({ commitIngesta: uc }))
      .post('/api/ingestas/commit')
      .field('password', 'clave-mala')
      .attach('file', Buffer.from('%PDF-1.4'), 'cartola.pdf');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PDF_PASSWORD_INCORRECTA');
    expect(JSON.stringify(res.body)).not.toContain('clave-mala');
  });

  it('reenvía req.body.password al CommitIngestaUseCase (Slice 3)', async () => {
    const uc = { execute: vi.fn().mockResolvedValue(Result.ok(COMMIT_OK)) };
    await request(probeApp({ commitIngesta: uc }))
      .post('/api/ingestas/commit')
      .field('password', 'mi-clave')
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(uc.execute).toHaveBeenCalledWith(
      expect.objectContaining({ password: 'mi-clave' }),
    );
  });

  it('sin password ⇒ forwarda undefined en commit, byte-idéntico (PDF-09)', async () => {
    const uc = { execute: vi.fn().mockResolvedValue(Result.ok(COMMIT_OK)) };
    await request(probeApp({ commitIngesta: uc }))
      .post('/api/ingestas/commit')
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(uc.execute).toHaveBeenCalledWith(
      expect.objectContaining({ password: undefined }),
    );
  });

  // issue #778 tramo 5a: catálogo CAÍDO (infra transitoria) → 503, no 500 —
  // distinto del catálogo INCOMPLETO (409 CATALOGO_INCOMPLETO, permanente).
  it('503 + code CATALOGO_NO_DISPONIBLE ante CategorizacionFallidaError (catalog-load fail, fail-closed)', async () => {
    const uc = {
      execute: vi
        .fn()
        .mockResolvedValue(
          Result.fail(new CategorizacionFallidaError('catálogo caído')),
        ),
    };
    const res = await request(probeApp({ commitIngesta: uc }))
      .post('/api/ingestas/commit')
      .attach('file', Buffer.from('contenido'), 'cartola.xlsx');

    expect(res.status).toBe(503);
    expect(res.body.code).toBe('CATALOGO_NO_DISPONIBLE');
    // Mensaje de usuario final fijo, nunca el motivo técnico interno del error.
    expect(res.body.message).not.toContain('catálogo caído');
  });
});
