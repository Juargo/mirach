/**
 * commit-ingesta.use-case.spec.ts — Unit tests for CommitIngestaUseCase (US-057 T-15 RED→GREEN).
 *
 * Covers spec scenarios CMT-01 through CMT-05 and design constraints
 * D-01/D-03/D-04/D-10/D-11/D-11a/D-13/D-15/D-16/D-17/D-18.
 *
 * Strategy: real PersistTransactionsUseCase wired with a FakeIngestaRepository,
 * so we inspect the TransaccionAPersistir[] array at the APPLICATION boundary
 * (persistirProcesada input). These assertions check the DOMAIN `Bucket` enum
 * (e.g. Bucket.Necesidades), NOT the physical FK string — this use-case test does
 * NOT exercise `aPersistencia`. FK resolution (Bucket enum → 'bucket-necesidades'
 * via BUCKET_IDS) lives in the infra adapter and is tested in transaccion.mapper.spec.ts
 * (PR2), per ADR-005/D-15.
 *
 * Pipeline fakes are wrapped in their concrete use-case classes (same pattern
 * as preview-ingesta.use-case.spec.ts, D-01 sibling).
 */
import { describe, it, expect } from 'vitest';
import {
  CommitIngestaUseCase,
  type CommitEdit,
} from './commit-ingesta.use-case';
import { EjecutarPipelineIngestaUseCase } from './ejecutar-pipeline-ingesta.use-case';
import { PersistTransactionsUseCase } from './persist-transactions.use-case';
import { DetectarDuplicadosUseCase } from './detectar-duplicados.use-case';
import { CategorizarTransaccionUseCase } from './categorizar-transaccion.use-case';
import { IngestFileUseCase } from './ingest-file.use-case';
import { DetectBankUseCase } from './detect-bank.use-case';
import { DetectPdfBankUseCase } from './detect-pdf-bank.use-case';
import { ValidateStructureUseCase } from './validate-structure.use-case';
import { ValidatePdfStructureUseCase } from './validate-pdf-structure.use-case';
import { NormalizeTransactionsUseCase } from './normalize-transactions.use-case';
import { NormalizePdfTransactionsUseCase } from './normalize-pdf-transactions.use-case';
import { Result } from '../../shared/result';
import { Transaccion } from '../../domain/value-objects/transaccion';
import { Bucket } from '../../domain/value-objects/bucket';
import { PatronClasificacion } from '../../domain/value-objects/patron-clasificacion';
import { BancoConocido } from '../../domain/value-objects/nombre-banco';
import { TipoCuentaConocido } from '../../domain/value-objects/tipo-cuenta';
import { PersistenciaFallidaError } from '../../domain/errors/persistencia-fallida.error';
import { CategorizacionFallidaError } from '../../domain/errors/categorizacion-fallida.error';
import { BancoNoReconocidoError } from '../../domain/errors/banco-no-reconocido.error';
import { NormalizacionInvalidaError } from '../../domain/errors/normalizacion-invalida.error';
import { RowIndexFueraDeRangoError } from '../../domain/errors/row-index-fuera-de-rango.error';
import { CategoriaFueraDeCatalogoError } from '../../domain/errors/categoria-fuera-de-catalogo.error';
import { PdfProtegidoError } from '../../domain/errors/pdf-protegido.error';
import { CartolaTarjetaNoSoportadaError } from '../../domain/errors/cartola-tarjeta-no-soportada.error';
import { SinMovimientosError } from '../../domain/errors/sin-movimientos.error';
import { CatalogoIncompletoError } from '../../domain/errors/catalogo-incompleto.error';
import type { IFileReader } from '../ports/file-reader.port';
import type { IBankDetector, DetectedBank } from '../ports/bank-detector.port';
import type { IPdfBankDetector } from '../ports/pdf-bank-detector.port';
import type {
  IStructureValidator,
  ValidatedStructure,
} from '../ports/structure-validator.port';
import type {
  IPdfStructureValidator,
  EstructuraPdfValidada,
} from '../ports/pdf-structure-validator.port';
import type { ITransactionNormalizer } from '../ports/transaction-normalizer.port';
import type { IPdfTransactionNormalizer } from '../ports/pdf-transaction-normalizer.port';
import type { IAccountRepository } from '../ports/account-repository.port';
import type {
  ITransaccionExistenteReader,
  TransaccionExistente,
} from '../ports/transaccion-existente-reader.port';
import type { ICatalogoClasificacion } from '../ports/catalogo-clasificacion.port';
import type {
  CategoriaConPatrones,
  ICategoriaRepository,
} from '../ports/categoria-repository.port';
import type { IRegistrarIngestaFallidaWriter } from '../ports/registrar-ingesta-fallida.port';
import type {
  IIngestaRepository,
  CrearIngestaProcesadaInput,
} from '../ports/ingesta-repository.port';
import type { CategoriaNoEncontradaError } from '../../domain/errors/categoria-no-encontrada.error';
import type { NombreCategoriaDuplicadoError } from '../../domain/errors/nombre-categoria-duplicado.error';
import { NoOpLogger } from '../../../test/support/logger.double';
import { EmisorEventosEnMemoria } from '../../../test/support/emisor-eventos.double';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const BANCO: DetectedBank = {
  banco: BancoConocido.BancoEstado,
  tipoCuenta: TipoCuentaConocido.CuentaRut,
  numeroCuenta: '111222333',
};

const ESTRUCTURA: ValidatedStructure = {
  banco: BancoConocido.BancoEstado,
  filaEncabezados: 1,
  primeraFilaDatos: 2,
  totalFilasDatos: 3,
};

const ESTRUCTURA_PDF: EstructuraPdfValidada = {
  banco: BancoConocido.BancoEstado,
  paginaInicioTabla: 1,
  rangosX: [],
  toleranciaY: 2,
};

const USUARIO_ID = 'user-123';
const ACCOUNT_ID = 'account-abc';
const INGESTA_ID = 'ingesta-xyz';

const CAT_NECESIDADES_ID = 'cat-necesidades-1';
const CAT_AHORRO_ID = 'cat-ahorro-1';
const CAT_SIN_PATRON_ID = 'cat-sin-patron-1';
const CAT_DESCONOCIDO_DESEOS_ID = 'cat-desconocido-deseos-1';

// ---------------------------------------------------------------------------
// Helper: Transaccion factory
// ---------------------------------------------------------------------------
function crearTx(
  descripcion: string,
  cargo: bigint = 1000n,
  abono: bigint = 0n,
): Transaccion {
  return Transaccion.crear({
    fecha: new Date('2026-05-14T00:00:00.000Z'),
    descripcion,
    cargo,
    abono,
  }).getValue();
}

// Three test transactions (no duplicates by default):
//   TX0: Necesidades candidate (cargo only)
//   TX1: Deseos candidate (cargo only)
//   TX2: Ingreso rule (abono > 0, cargo === 0)
const TX0 = crearTx('Supermercado', 15000n, 0n);
const TX1 = crearTx('Netflix', 10000n, 0n);
const TX2 = crearTx('Deposito ingreso', 0n, 500000n);
const TXS: Transaccion[] = [TX0, TX1, TX2];

// ---------------------------------------------------------------------------
// Fakes: file reader
// ---------------------------------------------------------------------------
class FakeFileReader implements IFileReader {
  getBuffer(): Buffer {
    return Buffer.from('PK\x03\x04'); // minimal valid buffer for IngestFileUseCase extension check
  }
  getOriginalName(): string {
    return 'cartola.xlsx';
  }
  getSizeInBytes(): number {
    return 4;
  }
}

/** Same-shape PDF file reader (D-09 carve-out test needs the PDF branch). */
class FakePdfFileReader implements IFileReader {
  getBuffer(): Buffer {
    return Buffer.from('%PDF-1.4');
  }
  getOriginalName(): string {
    return 'cartola.pdf';
  }
  getSizeInBytes(): number {
    return 8;
  }
}

// ---------------------------------------------------------------------------
// Fakes: pipeline collaborators — implementing the PORT interfaces
// (wrapped in concrete use-case classes inside buildSut)
// ---------------------------------------------------------------------------
class FakeBankDetector implements IBankDetector {
  failWith?: BancoNoReconocidoError;
  async detect(): Promise<Result<DetectedBank, BancoNoReconocidoError>> {
    if (this.failWith) return Result.fail(this.failWith);
    return Result.ok(BANCO);
  }
}

class FakeNoPdfBankDetector implements IPdfBankDetector {
  receivedPassword?: string;
  failWith?: any;
  async detect(
    _buffer: Buffer,
    _originalName: string,
    password?: string,
  ): Promise<Result<DetectedBank, any>> {
    this.receivedPassword = password;
    if (this.failWith) return Result.fail(this.failWith);
    return Result.ok(BANCO);
  }
}

class FakeStructureValidator implements IStructureValidator {
  estructura: ValidatedStructure = ESTRUCTURA;
  failWith?: any;
  async validate(): Promise<Result<ValidatedStructure, any>> {
    if (this.failWith) return Result.fail(this.failWith);
    return Result.ok(this.estructura);
  }
}

class FakePdfStructureValidator implements IPdfStructureValidator {
  async validate(): Promise<Result<EstructuraPdfValidada, any>> {
    return Result.ok(ESTRUCTURA_PDF);
  }
}

class FakeTransactionNormalizer implements ITransactionNormalizer {
  transacciones: ReadonlyArray<Transaccion> = TXS;
  failWith?: NormalizacionInvalidaError;
  async normalize(): Promise<Result<ReadonlyArray<Transaccion>, any>> {
    if (this.failWith) return Result.fail(this.failWith);
    return Result.ok(this.transacciones);
  }
}

class FakePdfTransactionNormalizer implements IPdfTransactionNormalizer {
  async normalize(): Promise<Result<ReadonlyArray<Transaccion>, any>> {
    return Result.ok(TXS);
  }
}

// ---------------------------------------------------------------------------
// Fakes: account repository
// ---------------------------------------------------------------------------
class FakeAccountRepository implements IAccountRepository {
  called = false;
  failWith?: PersistenciaFallidaError;
  async ensure(): Promise<
    Result<{ accountId: string }, PersistenciaFallidaError>
  > {
    this.called = true;
    if (this.failWith) return Result.fail(this.failWith);
    return Result.ok({ accountId: ACCOUNT_ID });
  }
}

// ---------------------------------------------------------------------------
// Fakes: transaccion existente reader (for dedup)
// ---------------------------------------------------------------------------
class FakeTransaccionExistenteReader implements ITransaccionExistenteReader {
  existentes: TransaccionExistente[] = [];
  failWith?: PersistenciaFallidaError;
  async buscarPorCuentaYRango(): Promise<
    Result<TransaccionExistente[], PersistenciaFallidaError>
  > {
    if (this.failWith) return Result.fail(this.failWith);
    return Result.ok(this.existentes);
  }
}

// ---------------------------------------------------------------------------
// Fakes: catalogo and categoria repo
// ---------------------------------------------------------------------------
class FakeCatalogoClasificacion implements ICatalogoClasificacion {
  failWith?: CategorizacionFallidaError;
  /** Injected auto-classification patterns; empty by default → SinCategoria. */
  patrones: ReadonlyArray<PatronClasificacion> = [];
  async findAll(): Promise<Result<any, CategorizacionFallidaError>> {
    if (this.failWith) return Result.fail(this.failWith);
    return Result.ok(this.patrones);
  }

  // CommitIngestaUseCase resuelve la categoría por defecto (#778) desde
  // listarConPatrones (categoriaRepo), no desde este método; stub sin uso
  // solo para satisfacer el port.
  async buscarCategoriaPorDefecto(): Promise<
    Result<{ id: string; nombre: string } | null, CategorizacionFallidaError>
  > {
    return Result.ok(null);
  }
}

class FakeCategoriaRepository implements ICategoriaRepository {
  categorias: CategoriaConPatrones[] = [];
  throwWith?: Error;
  /** #778 tramo 3/5 test default: representa "usuario CON su catálogo
   * completo" (tiene la `Desconocido` de Deseos) — inyectada automáticamente
   * en `listarConPatrones()` para que los tests de este archivo que NO
   * ejercitan esta dimensión (overlay, dedup, pipeline errors, etc.) no
   * empiecen a rechazar con `CatalogoIncompletoError` por una omisión no
   * relacionada. Los tests que SÍ quieren simular un catálogo incompleto
   * ponen esto en `false` explícitamente. */
  incluirDesconocidoDeseos = true;

  async listarConPatrones(): Promise<CategoriaConPatrones[]> {
    if (this.throwWith) throw this.throwWith;
    if (!this.incluirDesconocidoDeseos) return this.categorias;
    return [...this.categorias, CATEGORIA_DESCONOCIDO_DESEOS_DEFAULT];
  }
  async buscarPorId(): Promise<CategoriaConPatrones | null> {
    return null;
  }
  async existeNombre(): Promise<boolean> {
    return false;
  }
  async crearConPatrones(): Promise<
    Result<CategoriaConPatrones, NombreCategoriaDuplicadoError>
  > {
    throw new Error('not implemented in fake');
  }
  async actualizar(): Promise<
    Result<CategoriaConPatrones, NombreCategoriaDuplicadoError>
  > {
    throw new Error('not implemented in fake');
  }
  async eliminar(): Promise<Result<void, CategoriaNoEncontradaError>> {
    return Result.ok(undefined);
  }
}

// ---------------------------------------------------------------------------
// Fake: FALLIDA writer
// ---------------------------------------------------------------------------
class FakeFallidaWriter implements IRegistrarIngestaFallidaWriter {
  calls: Array<{ userId: string; nombreArchivo: string; motivo: string }> = [];
  async registrar(input: {
    userId: string;
    nombreArchivo: string;
    motivo: string;
  }): Promise<Result<void, PersistenciaFallidaError>> {
    this.calls.push(input);
    return Result.ok(undefined);
  }
}

// ---------------------------------------------------------------------------
// Fake: IIngestaRepository — records calls to persistirProcesada
// ---------------------------------------------------------------------------
class FakeIngestaRepository implements IIngestaRepository {
  calls: CrearIngestaProcesadaInput[] = [];
  failWith?: PersistenciaFallidaError;
  async persistirProcesada(
    input: CrearIngestaProcesadaInput,
  ): Promise<
    Result<{ ingestaId: string; total: number }, PersistenciaFallidaError>
  > {
    if (this.failWith) return Result.fail(this.failWith);
    this.calls.push(input);
    return Result.ok({
      ingestaId: INGESTA_ID,
      total: input.transacciones.length,
    });
  }
}

// ---------------------------------------------------------------------------
// Helper: CategoriaConPatrones factory
// ---------------------------------------------------------------------------
function makeCategoria(
  id: string,
  bucket: Bucket,
  patrones: CategoriaConPatrones['patrones'] = [],
): CategoriaConPatrones {
  return {
    id,
    nombre: `Categoria ${id}`,
    bucket,
    patrones,
    transaccionesCount: 0,
    icono: null,
    esInterna: false,
  };
}

/** #778 tramo 3/5 — la `Desconocido` interna de `BUCKET_POR_DEFECTO` (Deseos)
 * que `FakeCategoriaRepository.listarConPatrones()` inyecta por defecto.
 * Reusa el `CAT_DESCONOCIDO_DESEOS_ID` ya declarado más arriba (DRY — no
 * inventar un segundo id para la misma fila). */
const CATEGORIA_DESCONOCIDO_DESEOS_DEFAULT: CategoriaConPatrones = {
  ...makeCategoria(CAT_DESCONOCIDO_DESEOS_ID, Bucket.Deseos),
  nombre: 'Desconocido',
  esInterna: true,
};

// ---------------------------------------------------------------------------
// Helper: build the SUT — fakes wrapped in concrete use-case wrappers (D-01)
// ---------------------------------------------------------------------------
interface BuildOptions {
  bankDetector?: FakeBankDetector;
  pdfBankDetector?: FakeNoPdfBankDetector;
  normalizer?: FakeTransactionNormalizer;
  structureValidator?: FakeStructureValidator;
  accountRepo?: FakeAccountRepository;
  txExistenteReader?: FakeTransaccionExistenteReader;
  catalogoClasificacion?: FakeCatalogoClasificacion;
  categoriaRepo?: FakeCategoriaRepository;
  ingestaRepo?: FakeIngestaRepository;
  fallidaWriter?: FakeFallidaWriter;
}

function buildSut(opts: BuildOptions = {}) {
  const logger = new NoOpLogger();
  const bankDetector = opts.bankDetector ?? new FakeBankDetector();
  const pdfBankDetector = opts.pdfBankDetector ?? new FakeNoPdfBankDetector();
  const normalizer = opts.normalizer ?? new FakeTransactionNormalizer();
  const structureValidator =
    opts.structureValidator ?? new FakeStructureValidator();
  const accountRepo = opts.accountRepo ?? new FakeAccountRepository();
  const txExistenteReader =
    opts.txExistenteReader ?? new FakeTransaccionExistenteReader();
  const catalogoClasificacion =
    opts.catalogoClasificacion ?? new FakeCatalogoClasificacion();
  const categoriaRepo = opts.categoriaRepo ?? new FakeCategoriaRepository();
  const ingestaRepo = opts.ingestaRepo ?? new FakeIngestaRepository();
  const fallidaWriter = opts.fallidaWriter ?? new FakeFallidaWriter();
  const emisor = new EmisorEventosEnMemoria();

  // Wrap port-interface fakes in their concrete use-case classes (same pattern as
  // preview-ingesta.use-case.spec.ts — the pipeline constructor takes concrete classes)
  const pipeline = new EjecutarPipelineIngestaUseCase(
    new IngestFileUseCase(logger),
    new DetectBankUseCase(bankDetector, logger),
    new DetectPdfBankUseCase(pdfBankDetector, logger),
    new ValidateStructureUseCase(structureValidator, logger),
    new ValidatePdfStructureUseCase(new FakePdfStructureValidator(), logger),
    new NormalizeTransactionsUseCase(normalizer, logger),
    new NormalizePdfTransactionsUseCase(
      new FakePdfTransactionNormalizer(),
      logger,
    ),
    logger,
  );

  const detectarDuplicadosUseCase = new DetectarDuplicadosUseCase(
    txExistenteReader,
    logger,
  );
  const categorizarTransaccionUseCase = new CategorizarTransaccionUseCase(
    logger,
  );
  const persistTransactionsUseCase = new PersistTransactionsUseCase(
    ingestaRepo,
    logger,
  );

  const sut = new CommitIngestaUseCase(
    pipeline,
    accountRepo,
    detectarDuplicadosUseCase,
    catalogoClasificacion,
    categoriaRepo,
    categorizarTransaccionUseCase,
    persistTransactionsUseCase,
    fallidaWriter,
    logger,
    emisor,
  );

  return {
    sut,
    emisor,
    accountRepo,
    txExistenteReader,
    catalogoClasificacion,
    categoriaRepo,
    ingestaRepo,
    fallidaWriter,
  };
}

const FILE_READER = new FakeFileReader();
const NO_EDITS: CommitEdit[] = [];

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('CommitIngestaUseCase', () => {
  // --------------------------------------------------------------------------
  // (a) Overlay applied PRE-PERSIST — bucket domain enum, FK resolved by adapter
  // --------------------------------------------------------------------------
  describe('(a) overlay applied pre-persist', () => {
    it('persists rows with correct bucket domain enum; overlay row uses mapped bucket', async () => {
      const categoriaRepo = new FakeCategoriaRepository();
      categoriaRepo.categorias = [
        makeCategoria(CAT_NECESIDADES_ID, Bucket.Necesidades),
      ];
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ categoriaRepo, ingestaRepo });

      const edits: CommitEdit[] = [
        { rowIndex: 0, categoriaId: CAT_NECESIDADES_ID },
      ];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isOk()).toBe(true);
      expect(ingestaRepo.calls).toHaveLength(1);
      const txs = ingestaRepo.calls[0].transacciones;
      // TX0 (index 0) — overlay applies Necesidades via the Map
      expect(txs[0].bucket).toBe(Bucket.Necesidades);
      expect(txs[0].categoriaId).toBe(CAT_NECESIDADES_ID);
      // CLA-16: the person chose this category in the review.
      expect(txs[0].clasificacionManual).toBe(true);
      // Auto-classified and Ingreso rows stay movable by patterns.
      expect(txs[1].clasificacionManual).toBeFalsy();
      expect(txs[2].clasificacionManual).toBeFalsy();
      // TX1 (index 1) — no overlay, no pattern → destino por defecto (#778
      // tramo 3/5: commit siempre resuelve, y la Desconocido de Deseos que
      // FakeCategoriaRepository inyecta por defecto reemplaza al viejo
      // fail-safe SinCategoria — ver CATEGORIA_DESCONOCIDO_DESEOS_DEFAULT).
      expect(txs[1].bucket).toBe(Bucket.Deseos);
      expect(txs[1].categoriaId).toBe(CAT_DESCONOCIDO_DESEOS_ID);
      // TX2 (index 2) — Ingreso rule (abono>0, cargo===0); no overlay
      expect(txs[2].bucket).toBe(Bucket.Ingreso);
      expect(txs[2].categoriaId).toBeNull();
    });

    it('multi-overlay: each named row gets its own categoria; unnamed rows keep auto-classification', async () => {
      const categoriaRepo = new FakeCategoriaRepository();
      categoriaRepo.categorias = [
        makeCategoria(CAT_NECESIDADES_ID, Bucket.Necesidades),
        makeCategoria(CAT_AHORRO_ID, Bucket.Ahorro),
      ];
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ categoriaRepo, ingestaRepo });

      // Two overlays on different rows: TX0 → Necesidades, TX1 → Ahorro. TX2 unnamed.
      const edits: CommitEdit[] = [
        { rowIndex: 0, categoriaId: CAT_NECESIDADES_ID },
        { rowIndex: 1, categoriaId: CAT_AHORRO_ID },
      ];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isOk()).toBe(true);
      const txs = ingestaRepo.calls[0].transacciones;
      // TX0 — overlay Necesidades
      expect(txs[0].bucket).toBe(Bucket.Necesidades);
      expect(txs[0].categoriaId).toBe(CAT_NECESIDADES_ID);
      // TX1 — overlay Ahorro (proves overlays are applied per-row, not last-wins)
      expect(txs[1].bucket).toBe(Bucket.Ahorro);
      expect(txs[1].categoriaId).toBe(CAT_AHORRO_ID);
      // TX2 — unnamed → auto-classification (Ingreso rule)
      expect(txs[2].bucket).toBe(Bucket.Ingreso);
      expect(txs[2].categoriaId).toBeNull();
    });

    it('dedup-shift: overlay rowIndex maps to the ORIGINAL filas index, not the post-dedup idx', async () => {
      // TX0 is a DB duplicate at commit time — it is omitted. `nuevas` = [TX1, TX2].
      // The overlay names rowIndex:1 (TX1 in the pre-dedup `filas`). If the impl mistakenly
      // keyed the overlay by the post-dedup array index (idx), it would land on TX2 instead.
      // This pins `rowIndexDeNuevas` against an idx-vs-original-index regression.
      const txExistenteReader = new FakeTransaccionExistenteReader();
      txExistenteReader.existentes = [
        {
          fecha: TX0.fecha,
          descripcion: TX0.descripcion,
          cargo: TX0.cargo,
          abono: TX0.abono,
        },
      ];
      const categoriaRepo = new FakeCategoriaRepository();
      categoriaRepo.categorias = [
        makeCategoria(CAT_NECESIDADES_ID, Bucket.Necesidades),
      ];
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({
        txExistenteReader,
        categoriaRepo,
        ingestaRepo,
      });

      const edits: CommitEdit[] = [
        { rowIndex: 1, categoriaId: CAT_NECESIDADES_ID },
      ];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isOk()).toBe(true);
      const txs = ingestaRepo.calls[0].transacciones;
      // Exactly 2 rows persisted (TX0 dropped as duplicate).
      expect(txs).toHaveLength(2);
      // The row whose descripcion matches TX1 carries the overlaid categoria.
      const filaTX1 = txs.find(
        (t) => t.transaccion.descripcion === TX1.descripcion,
      );
      const filaTX2 = txs.find(
        (t) => t.transaccion.descripcion === TX2.descripcion,
      );
      expect(filaTX1).toBeDefined();
      expect(filaTX2).toBeDefined();
      expect(filaTX1!.categoriaId).toBe(CAT_NECESIDADES_ID);
      expect(filaTX1!.bucket).toBe(Bucket.Necesidades);
      // TX2 must NOT have received the overlay (it was rowIndex 2, not 1).
      expect(filaTX2!.categoriaId).toBeNull();
    });
  });

  // --------------------------------------------------------------------------
  // (k) Product rulings (2026-08-21): overlay null = DES-CLASIFICAR;
  //     Ingreso rule is IMMUTABLE (overlay ignored on Ingreso rows).
  // --------------------------------------------------------------------------
  describe('(k) overlay null = des-clasificar + Ingreso immutability (2026-08-21)', () => {
    // A pattern that auto-classifies TX0 ('Supermercado', cargo) to Necesidades.
    // Used to prove overlay-null DISCARDS the auto suggestion.
    function patronSupermercado(): PatronClasificacion {
      return new PatronClasificacion({
        id: 'p-supermercado',
        patron: 'supermercado',
        matchType: 'CONTAINS',
        categoria: {
          id: CAT_NECESIDADES_ID,
          nombre: 'Supermercado',
          bucket: Bucket.Necesidades,
        },
        prioridad: 10,
      });
    }

    // #778 tramo 3/5: el viejo fail-safe "overlay null + SIN Desconocido de
    // Deseos ⇒ {SinCategoria, null}" YA NO EXISTE — ese destino de
    // degradación desapareció. Un catálogo DISPONIBLE pero sin esa fila
    // ahora rechaza el commit ENTERO con `CatalogoIncompletoError`, antes de
    // aplicar overlay o persistir nada. "rule 1c" más abajo cubre el caso
    // feliz (usuario CON la Desconocido); este test cubre el caso sin ella.
    it('rule 1a: catálogo DISPONIBLE pero SIN Desconocido de Deseos ⇒ rechaza con CatalogoIncompletoError, nada se persiste', async () => {
      const catalogoClasificacion = new FakeCatalogoClasificacion();
      catalogoClasificacion.patrones = [patronSupermercado()];
      const categoriaRepo = new FakeCategoriaRepository();
      categoriaRepo.incluirDesconocidoDeseos = false;
      categoriaRepo.categorias = [
        makeCategoria(CAT_NECESIDADES_ID, Bucket.Necesidades),
      ];
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({
        catalogoClasificacion,
        categoriaRepo,
        ingestaRepo,
      });

      const edits: CommitEdit[] = [{ rowIndex: 0, categoriaId: null }];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(CatalogoIncompletoError);
      expect(ingestaRepo.calls).toHaveLength(0);
    });

    it('rule 1c (#778): overlay null + el usuario TIENE la Desconocido de Deseos ⇒ enruta al default, no a SinCategoria', async () => {
      // Auto-classification WOULD put TX0 in Necesidades; overlay null must
      // DES-CLASIFICAR — y, con la Desconocido de Deseos disponible, el
      // destino por defecto reemplaza al viejo fail-safe SinCategoria.
      const catalogoClasificacion = new FakeCatalogoClasificacion();
      catalogoClasificacion.patrones = [patronSupermercado()];
      const categoriaRepo = new FakeCategoriaRepository();
      categoriaRepo.categorias = [
        makeCategoria(CAT_NECESIDADES_ID, Bucket.Necesidades),
        {
          ...makeCategoria(CAT_DESCONOCIDO_DESEOS_ID, Bucket.Deseos),
          nombre: 'Desconocido',
          esInterna: true,
        },
      ];
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({
        catalogoClasificacion,
        categoriaRepo,
        ingestaRepo,
      });

      const edits: CommitEdit[] = [{ rowIndex: 0, categoriaId: null }];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isOk()).toBe(true);
      const txs = ingestaRepo.calls[0].transacciones;
      expect(txs[0].bucket).toBe(Bucket.Deseos);
      expect(txs[0].categoriaId).toBe(CAT_DESCONOCIDO_DESEOS_ID);
    });

    it('rule 1b: already-default-destino row + overlay null ⇒ mismo destino por defecto, no error', async () => {
      // TX1 ('Netflix', cargo) no tiene patrón que matchee → auto-clasifica
      // al destino por defecto (#778 tramo 3/5: la Desconocido de Deseos que
      // FakeCategoriaRepository inyecta por defecto). Overlay null es un
      // no-op-equivalente: DES-CLASIFICAR route al MISMO destino.
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ ingestaRepo });

      const edits: CommitEdit[] = [{ rowIndex: 1, categoriaId: null }];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isOk()).toBe(true);
      const txs = ingestaRepo.calls[0].transacciones;
      expect(txs[1].bucket).toBe(Bucket.Deseos);
      expect(txs[1].categoriaId).toBe(CAT_DESCONOCIDO_DESEOS_ID);
    });

    it('rule 2a: Ingreso row + overlay with a valid own categoriaId ⇒ Ingreso persists, overlay ignored', async () => {
      // TX2 ('Deposito ingreso', abono>0 cargo===0) is an Ingreso row. Overlay must be IGNORED.
      const categoriaRepo = new FakeCategoriaRepository();
      categoriaRepo.categorias = [
        makeCategoria(CAT_NECESIDADES_ID, Bucket.Necesidades),
      ];
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ categoriaRepo, ingestaRepo });

      const edits: CommitEdit[] = [
        { rowIndex: 2, categoriaId: CAT_NECESIDADES_ID },
      ];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isOk()).toBe(true); // silently ignored, not an error
      const txs = ingestaRepo.calls[0].transacciones;
      // TX2 — Ingreso is IMMUTABLE: bucket Ingreso, categoria null, overlay ignored
      expect(txs[2].bucket).toBe(Bucket.Ingreso);
      expect(txs[2].categoriaId).toBeNull();
    });

    it('rule 2b: Ingreso row + overlay null ⇒ Ingreso persists (overlay ignored)', async () => {
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ ingestaRepo });

      const edits: CommitEdit[] = [{ rowIndex: 2, categoriaId: null }];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isOk()).toBe(true);
      const txs = ingestaRepo.calls[0].transacciones;
      expect(txs[2].bucket).toBe(Bucket.Ingreso);
      expect(txs[2].categoriaId).toBeNull();
    });

    it('rule 2 + D-10: cross-tenant categoriaId targeting an Ingreso row STILL 400s (global validation precedes per-row application)', async () => {
      // The overlay targets the Ingreso row (TX2) with a FOREIGN categoriaId. Even though the
      // per-row rule would ignore the overlay, cross-tenant validation runs GLOBALLY first ⇒ 400.
      const categoriaRepo = new FakeCategoriaRepository();
      categoriaRepo.categorias = [
        makeCategoria(CAT_NECESIDADES_ID, Bucket.Necesidades),
      ];
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ categoriaRepo, ingestaRepo });

      const edits: CommitEdit[] = [
        { rowIndex: 2, categoriaId: 'cat-de-otro-usuario' },
      ];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(CategoriaFueraDeCatalogoError);
      expect(ingestaRepo.calls).toHaveLength(0); // nothing persisted
    });
  });

  // --------------------------------------------------------------------------
  // (b) Overlay bucket from listarConPatrones map — NOT re-classification
  // --------------------------------------------------------------------------
  describe('(b) overlay bucket from listarConPatrones map (D-15)', () => {
    it('uses categoria bucket from the Map, not auto-classification', async () => {
      const categoriaRepo = new FakeCategoriaRepository();
      categoriaRepo.categorias = [makeCategoria(CAT_AHORRO_ID, Bucket.Ahorro)];
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ categoriaRepo, ingestaRepo });

      // TX0 would auto-classify to SinCategoria; overlay assigns cat-ahorro → Ahorro bucket
      const edits: CommitEdit[] = [{ rowIndex: 0, categoriaId: CAT_AHORRO_ID }];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isOk()).toBe(true);
      const txs = ingestaRepo.calls[0].transacciones;
      expect(txs[0].bucket).toBe(Bucket.Ahorro);
      expect(txs[0].categoriaId).toBe(CAT_AHORRO_ID);
    });
  });

  // --------------------------------------------------------------------------
  // (c) rowIndex validation — BEFORE classification; out-of-range → 400
  // --------------------------------------------------------------------------
  describe('(c) rowIndex validation (D-04/5a)', () => {
    it('out-of-range rowIndex → RowIndexFueraDeRangoError; nothing persisted', async () => {
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ ingestaRepo });

      // TXS has 3 rows (0,1,2); rowIndex=15 is out-of-range
      const edits: CommitEdit[] = [{ rowIndex: 15, categoriaId: null }];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(RowIndexFueraDeRangoError);
      expect(ingestaRepo.calls).toHaveLength(0);
    });

    it('duplicate rowIndex in overlay → RowIndexFueraDeRangoError with causa=duplicado', async () => {
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ ingestaRepo });

      const edits: CommitEdit[] = [
        { rowIndex: 0, categoriaId: null },
        { rowIndex: 0, categoriaId: null }, // duplicate
      ];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isFail()).toBe(true);
      const error = result.getError() as RowIndexFueraDeRangoError;
      expect(error).toBeInstanceOf(RowIndexFueraDeRangoError);
      expect(error.causa).toBe('duplicado');
      expect(ingestaRepo.calls).toHaveLength(0);
    });

    it('rowIndex validated against pre-dedup filas.length, not nuevas.length (D-11a)', async () => {
      // TX0 is a duplicate at commit time — rowIndex=0 is still in [0, filas.length=3)
      // So the overlay for rowIndex=0 must NOT produce RowIndexFueraDeRangoError.
      // The in-range-but-duplicate entry is silently dropped (D-11a).
      const txExistenteReader = new FakeTransaccionExistenteReader();
      txExistenteReader.existentes = [
        {
          fecha: TX0.fecha,
          descripcion: TX0.descripcion,
          cargo: TX0.cargo,
          abono: TX0.abono,
        },
      ];
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ txExistenteReader, ingestaRepo });

      // rowIndex=0 is in-range for filas (length=3), though TX0 is a duplicate
      const edits: CommitEdit[] = [{ rowIndex: 0, categoriaId: null }];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      // Must succeed (in-range duplicate overlay silently dropped — D-11a)
      expect(result.isOk()).toBe(true);
      // TX0 was omitted as dup; only TX1+TX2 persist
      expect(ingestaRepo.calls[0].transacciones).toHaveLength(2);
    });
  });

  // --------------------------------------------------------------------------
  // (d) Cross-tenant categoriaId rejection (CMT-03, D-10, RNF-SEC-006)
  // --------------------------------------------------------------------------
  describe('(d) cross-tenant categoriaId rejection', () => {
    it('categoriaId not in listarConPatrones set → CategoriaFueraDeCatalogoError; nothing persisted', async () => {
      const categoriaRepo = new FakeCategoriaRepository();
      categoriaRepo.categorias = [
        makeCategoria(CAT_NECESIDADES_ID, Bucket.Necesidades),
      ];
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ categoriaRepo, ingestaRepo });

      const edits: CommitEdit[] = [
        { rowIndex: 0, categoriaId: 'cat-other-user-xyz' },
      ];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(CategoriaFueraDeCatalogoError);
      expect(ingestaRepo.calls).toHaveLength(0);
    });

    it('pattern-less own categoria (in listarConPatrones but not in findAll) is accepted (D-10)', async () => {
      // cat-sin-patron has no patterns — it IS in listarConPatrones but NOT visible to findAll
      const categoriaRepo = new FakeCategoriaRepository();
      categoriaRepo.categorias = [
        makeCategoria(CAT_SIN_PATRON_ID, Bucket.Ahorro, []),
      ];
      const catalogoClasificacion = new FakeCatalogoClasificacion();
      // findAll returns empty (no patterns) — but the categoria IS in listarConPatrones
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({
        categoriaRepo,
        catalogoClasificacion,
        ingestaRepo,
      });

      const edits: CommitEdit[] = [
        { rowIndex: 0, categoriaId: CAT_SIN_PATRON_ID },
      ];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isOk()).toBe(true); // accepted — own categoria
      expect(ingestaRepo.calls[0].transacciones[0].categoriaId).toBe(
        CAT_SIN_PATRON_ID,
      );
    });

    it('null categoriaId in overlay is always valid (no cross-tenant risk)', async () => {
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ ingestaRepo });

      const edits: CommitEdit[] = [{ rowIndex: 0, categoriaId: null }];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isOk()).toBe(true);
    });
  });

  // --------------------------------------------------------------------------
  // (e) Catalog-down fail-closed — persists nothing (D-10/D-18)
  // --------------------------------------------------------------------------
  describe('(e) catalog-down fail-closed', () => {
    it('findAll failure → commit returns CategorizacionFallidaError; persistirProcesada NOT called', async () => {
      const catalogoClasificacion = new FakeCatalogoClasificacion();
      catalogoClasificacion.failWith = new CategorizacionFallidaError(
        'DB down',
      );
      const ingestaRepo = new FakeIngestaRepository();
      const { sut, fallidaWriter } = buildSut({
        catalogoClasificacion,
        ingestaRepo,
      });

      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(CategorizacionFallidaError);
      expect(ingestaRepo.calls).toHaveLength(0);
      expect(fallidaWriter.calls).toHaveLength(0); // NO FALLIDA (D-18)
    });

    it('listarConPatrones throws → PersistenciaFallidaError; nothing persisted; NO FALLIDA', async () => {
      const categoriaRepo = new FakeCategoriaRepository();
      categoriaRepo.throwWith = new Error('Unexpected DB connection error');
      const ingestaRepo = new FakeIngestaRepository();
      const { sut, fallidaWriter } = buildSut({ categoriaRepo, ingestaRepo });

      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(PersistenciaFallidaError);
      expect(ingestaRepo.calls).toHaveLength(0);
      expect(fallidaWriter.calls).toHaveLength(0); // NO FALLIDA (D-18 inner layer)
    });
  });

  // --------------------------------------------------------------------------
  // (f) Dedup at commit — omit + count; never aborts (CMT-02)
  // --------------------------------------------------------------------------
  describe('(f) dedup at commit — omit + count (CMT-02)', () => {
    it('duplicate rows omitted; non-duplicate rows persist; duplicadosOmitidos reported', async () => {
      const txExistenteReader = new FakeTransaccionExistenteReader();
      txExistenteReader.existentes = [
        {
          fecha: TX0.fecha,
          descripcion: TX0.descripcion,
          cargo: TX0.cargo,
          abono: TX0.abono,
        },
      ];
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ txExistenteReader, ingestaRepo });

      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(result.isOk()).toBe(true);
      const commitResult = result.getValue();
      expect(commitResult.duplicadosOmitidos).toBe(1);
      expect(commitResult.totalTransacciones).toBe(2); // TX1 + TX2
      expect(ingestaRepo.calls[0].transacciones).toHaveLength(2);
    });

    it('all rows duplicate at commit — succeeds with totalTransacciones: 0', async () => {
      const txExistenteReader = new FakeTransaccionExistenteReader();
      txExistenteReader.existentes = TXS.map((tx) => ({
        fecha: tx.fecha,
        descripcion: tx.descripcion,
        cargo: tx.cargo,
        abono: tx.abono,
      }));
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ txExistenteReader, ingestaRepo });

      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(result.isOk()).toBe(true);
      const commitResult = result.getValue();
      expect(commitResult.duplicadosOmitidos).toBe(3);
      expect(commitResult.totalTransacciones).toBe(0);
      // persistirProcesada must still be called (with empty transacciones)
      expect(ingestaRepo.calls).toHaveLength(1);
    });
  });

  // --------------------------------------------------------------------------
  // (g) ensure() called by CommitIngestaUseCase; FALLIDA semantics (D-01/D-18)
  // --------------------------------------------------------------------------
  describe('(g) ensure() + FALLIDA semantics', () => {
    it('ensure() is called once per commit execution', async () => {
      const accountRepo = new FakeAccountRepository();
      const { sut } = buildSut({ accountRepo });

      await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(accountRepo.called).toBe(true);
    });

    it('ensure() failure → that PersistenciaFallidaError; nothing persisted; FALLIDA NOT registered', async () => {
      // D-11/D-18: ensure() returns Result.fail(PersistenciaFallidaError) as a normal early
      // return (not a throw). Per D-11 the FALLIDA writer is invoked ONLY for pipeline failures
      // (parse/detect/validate, before ensure) and by the OUTER catch backstop for unexpected
      // THROWS after the pipeline. A post-pipeline infra Result.fail (ensure/dedup/catalog) is a
      // retryable request error — "nothing was ingested" — so FALLIDA is NOT registered.
      const accountRepo = new FakeAccountRepository();
      const ensureError = new PersistenciaFallidaError('ensure DB fault');
      accountRepo.failWith = ensureError;
      const ingestaRepo = new FakeIngestaRepository();
      const fallidaWriter = new FakeFallidaWriter();
      const { sut } = buildSut({ accountRepo, ingestaRepo, fallidaWriter });

      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBe(ensureError); // exactly that error, propagated
      expect(ingestaRepo.calls).toHaveLength(0); // persistirProcesada NOT called
      expect(fallidaWriter.calls).toHaveLength(0); // NO FALLIDA (post-pipeline Result.fail)
    });

    it('pipeline failure (BancoNoReconocidoError) → FALLIDA registered with nombreArchivo', async () => {
      const bankDetector = new FakeBankDetector();
      bankDetector.failWith = new BancoNoReconocidoError('cartola.xlsx');
      const fallidaWriter = new FakeFallidaWriter();
      const { sut } = buildSut({ bankDetector, fallidaWriter });

      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(BancoNoReconocidoError);
      expect(fallidaWriter.calls).toHaveLength(1);
      expect(fallidaWriter.calls[0].nombreArchivo).toBe('cartola.xlsx');
      expect(fallidaWriter.calls[0].userId).toBe(USUARIO_ID);
    });

    it('credit card statement (CartolaTarjetaNoSoportadaError) → nothing stored, FALLIDA NOT registered (IMP-02)', async () => {
      const bankDetector = new FakeBankDetector();
      bankDetector.failWith = new CartolaTarjetaNoSoportadaError('tarjeta.pdf');
      const fallidaWriter = new FakeFallidaWriter();
      const { sut } = buildSut({ bankDetector, fallidaWriter });

      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(CartolaTarjetaNoSoportadaError);
      expect(fallidaWriter.calls).toHaveLength(0); // NO FALLIDA: nothing is stored
    });

    it('pipeline failure (NormalizacionInvalidaError) → FALLIDA registered', async () => {
      const normalizer = new FakeTransactionNormalizer();
      normalizer.failWith = new NormalizacionInvalidaError('BancoEstado', [
        { tipo: 'FilaSinMontos', fila: 1 },
      ]);
      const fallidaWriter = new FakeFallidaWriter();
      const { sut } = buildSut({ normalizer, fallidaWriter });

      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(result.isFail()).toBe(true);
      expect(fallidaWriter.calls).toHaveLength(1);
    });

    it('overlay-validation 400 (RowIndexFueraDeRangoError) → FALLIDA NOT registered', async () => {
      const fallidaWriter = new FakeFallidaWriter();
      const { sut } = buildSut({ fallidaWriter });

      const edits: CommitEdit[] = [{ rowIndex: 999, categoriaId: null }];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(RowIndexFueraDeRangoError);
      expect(fallidaWriter.calls).toHaveLength(0); // NO FALLIDA
    });

    it('cross-tenant rejection (CategoriaFueraDeCatalogoError) → FALLIDA NOT registered', async () => {
      const categoriaRepo = new FakeCategoriaRepository();
      categoriaRepo.categorias = []; // no own categories
      const fallidaWriter = new FakeFallidaWriter();
      const { sut } = buildSut({ categoriaRepo, fallidaWriter });

      const edits: CommitEdit[] = [
        { rowIndex: 0, categoriaId: 'cat-other-user' },
      ];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(CategoriaFueraDeCatalogoError);
      expect(fallidaWriter.calls).toHaveLength(0);
    });

    it('catalog-down → FALLIDA NOT registered', async () => {
      const catalogoClasificacion = new FakeCatalogoClasificacion();
      catalogoClasificacion.failWith = new CategorizacionFallidaError(
        'DB error',
      );
      const fallidaWriter = new FakeFallidaWriter();
      const { sut } = buildSut({ catalogoClasificacion, fallidaWriter });

      await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(fallidaWriter.calls).toHaveLength(0); // NO FALLIDA
    });
  });

  // --------------------------------------------------------------------------
  // (h) Never throws — always returns Result (D-18)
  // --------------------------------------------------------------------------
  describe('(h) never throws', () => {
    it('persist failure → returns Result.fail, does not throw', async () => {
      const ingestaRepo = new FakeIngestaRepository();
      ingestaRepo.failWith = new PersistenciaFallidaError('DB connection lost');
      const { sut } = buildSut({ ingestaRepo });

      // Must not throw; must return a Result
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });
      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(PersistenciaFallidaError);
    });

    it('dedup reader failure → PersistenciaFallidaError propagates; nothing persisted; NO FALLIDA', async () => {
      // DetectarDuplicadosUseCase surfaces the reader's Result.fail (post-pipeline infra
      // fault). Like ensure-failure, this is a retryable request error → no FALLIDA (D-11).
      const txExistenteReader = new FakeTransaccionExistenteReader();
      const dedupError = new PersistenciaFallidaError('dedup reader DB fault');
      txExistenteReader.failWith = dedupError;
      const ingestaRepo = new FakeIngestaRepository();
      const fallidaWriter = new FakeFallidaWriter();
      const { sut } = buildSut({
        txExistenteReader,
        ingestaRepo,
        fallidaWriter,
      });

      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBe(dedupError);
      expect(ingestaRepo.calls).toHaveLength(0); // nothing persisted
      expect(fallidaWriter.calls).toHaveLength(0); // NO FALLIDA
    });
  });

  // --------------------------------------------------------------------------
  // (i) CommitIngestaResult.transacciones from pre-persist retained array (§5.2b)
  // --------------------------------------------------------------------------
  describe('(i) transacciones from pre-persist retained array', () => {
    it('result.transacciones carries correct fields for all rows', async () => {
      const categoriaRepo = new FakeCategoriaRepository();
      categoriaRepo.categorias = [
        makeCategoria(CAT_NECESIDADES_ID, Bucket.Necesidades),
      ];
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ categoriaRepo, ingestaRepo });

      const edits: CommitEdit[] = [
        { rowIndex: 0, categoriaId: CAT_NECESIDADES_ID },
      ];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isOk()).toBe(true);
      const { transacciones } = result.getValue();
      expect(transacciones).toHaveLength(3); // all TXS (no duplicates)

      // TX0 — overlaid to Necesidades
      expect(transacciones[0].bucket).toBe(Bucket.Necesidades);
      expect(transacciones[0].categoriaId).toBe(CAT_NECESIDADES_ID);
      expect(typeof transacciones[0].cargo).toBe('bigint');
      expect(typeof transacciones[0].abono).toBe('bigint');

      // TX2 — Ingreso rule
      expect(transacciones[2].bucket).toBe(Bucket.Ingreso);
      expect(transacciones[2].categoriaId).toBeNull();
    });
  });

  // --------------------------------------------------------------------------
  // (j) Unmatched rows persist a REAL FK, never bucketId: null (D-11/j).
  // #778 tramo 3/5: el destino real de un unmatched cambió de
  // `Bucket.SinCategoria` (retirado como fail-safe de commit) a la
  // `Desconocido` de `BUCKET_POR_DEFECTO` — pero la garantía que este test
  // protege ("commit siempre resuelve pre-persist, nunca deja null") sigue
  // siendo la misma.
  // --------------------------------------------------------------------------
  describe('(j) unmatched rows persist a real FK (default #778), not null', () => {
    it('unmatched non-Ingreso rows persist bucket: Bucket.Deseos + la Desconocido (commit never produces bucketId: null)', async () => {
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ ingestaRepo });

      // TX0 and TX1 have no patterns → destino por defecto (#778); TX2 is Ingreso
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(result.isOk()).toBe(true);
      const txs = ingestaRepo.calls[0].transacciones;
      // TX0 — destino por defecto (not null — commit resolves pre-persist)
      expect(txs[0].bucket).toBe(Bucket.Deseos);
      expect(txs[0].categoriaId).toBe(CAT_DESCONOCIDO_DESEOS_ID);
      expect(txs[0].bucket).not.toBeNull();
      // TX1 — destino por defecto
      expect(txs[1].bucket).toBe(Bucket.Deseos);
      expect(txs[1].categoriaId).toBe(CAT_DESCONOCIDO_DESEOS_ID);
      // TX2 — Ingreso
      expect(txs[2].bucket).toBe(Bucket.Ingreso);
    });
  });

  // --------------------------------------------------------------------------
  // CommitIngestaResult fields (CMT-05)
  // --------------------------------------------------------------------------
  describe('CommitIngestaResult shape (CMT-05)', () => {
    it('carries ingestaId, totalTransacciones, duplicadosOmitidos, transacciones[]', async () => {
      const ingestaRepo = new FakeIngestaRepository();
      const { sut } = buildSut({ ingestaRepo });

      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(result.isOk()).toBe(true);
      const {
        ingestaId,
        totalTransacciones,
        duplicadosOmitidos,
        transacciones,
      } = result.getValue();
      expect(ingestaId).toBe(INGESTA_ID);
      expect(totalTransacciones).toBe(3);
      expect(duplicadosOmitidos).toBe(0);
      expect(transacciones).toHaveLength(3);
    });
  });

  // --------------------------------------------------------------------------
  // Amounts scrubbed from error messages (ADR-013)
  // --------------------------------------------------------------------------
  describe('amounts scrubbed from error messages (ADR-013)', () => {
    it('RowIndexFueraDeRangoError message contains no transaction amount data', async () => {
      const { sut } = buildSut({});
      const edits: CommitEdit[] = [{ rowIndex: 99, categoriaId: null }];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isFail()).toBe(true);
      const msg = result.getError().message;
      // Raw transaction amounts (15000, 10000, 500000) must NOT appear
      expect(msg).not.toContain('15000');
      expect(msg).not.toContain('10000');
      expect(msg).not.toContain('500000');
    });

    it('CategoriaFueraDeCatalogoError message contains no transaction amount data', async () => {
      const categoriaRepo = new FakeCategoriaRepository();
      categoriaRepo.categorias = [];
      const { sut } = buildSut({ categoriaRepo });
      const edits: CommitEdit[] = [
        { rowIndex: 0, categoriaId: 'cat-external' },
      ];
      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits,
      });

      expect(result.isFail()).toBe(true);
      const msg = result.getError().message;
      expect(msg).not.toContain('15000');
    });
  });

  // ---------------------------------------------------------------------------
  // D-09 — FALLIDA carve-out for a password-protected/wrong-password PDF.
  // MERGE-BLOCKING (tasks.md Phase 9.1): a missing carve-out compiles,
  // typechecks, lints clean and returns the correct 400 — the ONLY detector
  // is this test asserting the FALLIDA writer was NOT called.
  // ---------------------------------------------------------------------------
  describe('(d) D-09 — PdfProtegidoError does NOT register a FALLIDA row', () => {
    it('el pipeline falla con PdfProtegidoError → NO se llama a ingestaFallidaWriter.registrar, y el commit igual retorna Fail(PdfProtegidoError)', async () => {
      const pdfBankDetector = new FakeNoPdfBankDetector();
      pdfBankDetector.failWith = new PdfProtegidoError(
        'cartola.pdf',
        'password-incorrecta',
      );
      const fallidaWriter = new FakeFallidaWriter();
      const { sut } = buildSut({ pdfBankDetector, fallidaWriter });

      const result = await sut.execute({
        fileReader: new FakePdfFileReader(),
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(PdfProtegidoError);
      // El detector — merge-blocking: SIN el carve-out, este assert falla.
      expect(fallidaWriter.calls).toHaveLength(0);
    });

    it('3 intentos consecutivos con password incorrecta → 0 filas FALLIDA registradas (spec PDF-08)', async () => {
      const pdfBankDetector = new FakeNoPdfBankDetector();
      pdfBankDetector.failWith = new PdfProtegidoError(
        'cartola.pdf',
        'password-incorrecta',
      );
      const fallidaWriter = new FakeFallidaWriter();
      const { sut } = buildSut({ pdfBankDetector, fallidaWriter });

      for (let i = 0; i < 3; i++) {
        const result = await sut.execute({
          fileReader: new FakePdfFileReader(),
          userId: USUARIO_ID,
          edits: NO_EDITS,
        });
        expect(result.isFail()).toBe(true);
      }

      expect(fallidaWriter.calls).toHaveLength(0);
    });

    it('forwarda la password recibida al pipeline compartido (CommitIngestaInput.password)', async () => {
      const pdfBankDetector = new FakeNoPdfBankDetector();
      const { sut } = buildSut({ pdfBankDetector });

      const result = await sut.execute({
        fileReader: new FakePdfFileReader(),
        userId: USUARIO_ID,
        edits: NO_EDITS,
        password: 'la-clave',
      });

      expect(result.isOk()).toBe(true);
      expect(pdfBankDetector.receivedPassword).toBe('la-clave');
    });

    it('un fallo NO relacionado con password SÍ sigue registrando FALLIDA (regresión — el carve-out no se sobre-aplica)', async () => {
      const bankDetector = new FakeBankDetector();
      bankDetector.failWith = new BancoNoReconocidoError('cartola.xlsx');
      const fallidaWriter = new FakeFallidaWriter();
      const { sut } = buildSut({ bankDetector, fallidaWriter });

      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(BancoNoReconocidoError);
      expect(fallidaWriter.calls).toHaveLength(1);
    });
  });

  // ---------------------------------------------------------------------------
  // D-10 — a zero-movement commit DOES register a FALLIDA row (no carve-out,
  // opposite of PdfProtegidoError's D-09 carve-out above): no field to change,
  // no retry that helps, this is a genuine terminal failure and the only
  // durable trace that the user tried to import an unreadable statement.
  // ---------------------------------------------------------------------------
  describe('(e) D-10 — SinMovimientosError DOES register a FALLIDA row (no carve-out)', () => {
    it('el pipeline normaliza a 0 movimientos → SÍ se llama a ingestaFallidaWriter.registrar exactamente una vez, con motivo === error.message', async () => {
      const normalizer = new FakeTransactionNormalizer();
      normalizer.transacciones = [];
      const fallidaWriter = new FakeFallidaWriter();
      const { sut } = buildSut({ normalizer, fallidaWriter });

      const result = await sut.execute({
        fileReader: FILE_READER,
        userId: USUARIO_ID,
        edits: NO_EDITS,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(SinMovimientosError);
      expect(fallidaWriter.calls).toHaveLength(1);
      expect(fallidaWriter.calls[0]).toEqual({
        userId: USUARIO_ID,
        nombreArchivo: 'cartola.xlsx',
        motivo: result.getError().message,
      });
    });
  });
});

describe('CommitIngestaUseCase — product events (ADR-011 §2, #389)', () => {
  it('emits ingesta_confirmada with the bank, the format and the classification counts', async () => {
    const { sut, emisor } = buildSut();

    const result = await sut.execute({
      fileReader: FILE_READER,
      userId: USUARIO_ID,
      edits: NO_EDITS,
    });

    // Two spending rows (the income row does not count); the default catalog
    // has no patterns, so both land in the default Desconocido.
    expect(result.isOk()).toBe(true);
    expect(emisor.emitidos).toEqual([
      {
        userId: USUARIO_ID,
        evento: {
          nombre: 'ingesta_confirmada',
          propiedades: {
            banco: 'BancoEstado',
            formato: 'xlsx',
            movimientos: 2,
            desconocidos: 2,
          },
        },
      },
    ]);
  });

  it('does not count a row the person moved to an own category', async () => {
    const categoriaRepo = new FakeCategoriaRepository();
    categoriaRepo.categorias = [
      makeCategoria(CAT_SIN_PATRON_ID, Bucket.Ahorro, []),
    ];
    const { sut, emisor } = buildSut({ categoriaRepo });

    await sut.execute({
      fileReader: FILE_READER,
      userId: USUARIO_ID,
      edits: [{ rowIndex: 0, categoriaId: CAT_SIN_PATRON_ID }],
    });

    expect(emisor.emitidos[0]?.evento).toMatchObject({
      nombre: 'ingesta_confirmada',
      propiedades: { movimientos: 2, desconocidos: 1 },
    });
  });

  it('emits ingesta_fallida at the commit stage when the bank is not recognized', async () => {
    const bankDetector = new FakeBankDetector();
    bankDetector.failWith = new BancoNoReconocidoError('cartola.xlsx');
    const { sut, emisor } = buildSut({ bankDetector });

    await sut.execute({
      fileReader: FILE_READER,
      userId: USUARIO_ID,
      edits: NO_EDITS,
    });

    expect(emisor.emitidos).toEqual([
      {
        userId: USUARIO_ID,
        evento: {
          nombre: 'ingesta_fallida',
          propiedades: {
            etapa: 'commit',
            codigo: 'banco_no_reconocido',
            formato: 'xlsx',
          },
        },
      },
    ]);
  });

  it('emits ingesta_fallida with the bank when the edits are invalid', async () => {
    const { sut, emisor } = buildSut();

    await sut.execute({
      fileReader: FILE_READER,
      userId: USUARIO_ID,
      edits: [{ rowIndex: 999, categoriaId: CAT_NECESIDADES_ID }],
    });

    expect(emisor.emitidos.map((e) => e.evento)).toEqual([
      {
        nombre: 'ingesta_fallida',
        propiedades: {
          etapa: 'commit',
          codigo: 'ediciones_invalidas',
          banco: 'BancoEstado',
          formato: 'xlsx',
        },
      },
    ]);
  });
});
