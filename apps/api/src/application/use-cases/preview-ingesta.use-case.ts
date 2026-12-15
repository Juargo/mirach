import {
  SIN_LIMITE_BANCOS,
  type ILimiteBancos,
} from '../services/limite-bancos-plan-gratis';
import { PlanPlusRequeridoError } from '../../domain/errors/plan-plus-requerido.error';
import { Result } from '../../shared/result';
import { Transaccion } from '../../domain/value-objects/transaccion';
import { Bucket } from '../../domain/value-objects/bucket';
import { PersistenciaFallidaError } from '../../domain/errors/persistencia-fallida.error';
import { ExtensionNoPermitidaError } from '../../domain/errors/extension-no-permitida.error';
import { BancoNoReconocidoError } from '../../domain/errors/banco-no-reconocido.error';
import { EstructuraInvalidaError } from '../../domain/errors/estructura-invalida.error';
import { NormalizacionInvalidaError } from '../../domain/errors/normalizacion-invalida.error';
import { PdfInvalidoError } from '../../domain/errors/pdf-invalido.error';
import { PdfSinTextoError } from '../../domain/errors/pdf-sin-texto.error';
import { PdfExcedeLimiteError } from '../../domain/errors/pdf-excede-limite.error';
import { CartolaTarjetaNoSoportadaError } from '../../domain/errors/cartola-tarjeta-no-soportada.error';
import { PdfProtegidoError } from '../../domain/errors/pdf-protegido.error';
import { EstructuraPdfInvalidaError } from '../../domain/errors/estructura-pdf-invalida.error';
import { RangoFechasInvalidoError } from '../../domain/errors/rango-fechas-invalido.error';
import { SinMovimientosError } from '../../domain/errors/sin-movimientos.error';
import { CatalogoIncompletoError } from '../../domain/errors/catalogo-incompleto.error';
import { CategorizacionFallidaError } from '../../domain/errors/categorizacion-fallida.error';
import { IFileReader } from '../ports/file-reader.port';
import { DetectedBank } from '../ports/bank-detector.port';
import { IAccountReader } from '../ports/account-reader.port';
import { ITransaccionExistenteReader } from '../ports/transaccion-existente-reader.port';
import { ICatalogoClasificacion } from '../ports/catalogo-clasificacion.port';
import {
  ContextoPipelineIngesta,
  EjecutarPipelineIngestaUseCase,
} from './ejecutar-pipeline-ingesta.use-case';
import { CategorizarTransaccionUseCase } from './categorizar-transaccion.use-case';
import { rangoFechas, marcarDuplicados } from './marcar-duplicados.helper';
import { ILogger } from '../ports/logger.port';
import {
  BUCKET_POR_DEFECTO,
  CategoriaPorDefecto,
} from '../services/categoria-por-defecto';
import {
  agruparClasificacionPreview,
  FilaClasificadaPreview,
  ResumenClasificacionPreview,
} from '../../domain/value-objects/resumen-clasificacion-preview';
import type { IEmisorEventos } from '../ports/emisor-eventos.port';
import {
  emitirResultadoIngesta,
  formatoDeLector,
} from '../services/eventos-ingesta';
import { EtapaIngesta } from '../../domain/value-objects/evento-producto';

/**
 * Entrada del preview: archivo + usuario propietario (D-06: dedup scoped a
 * userId). `password?` (design.md D-08) desbloquea un PDF cifrado — a
 * diferencia de `ProcessIngestaInput` (D-02), preview SÍ acepta este campo
 * porque es la superficie del flujo preview→commit, no el endpoint one-shot
 * deprecado.
 */
export interface PreviewIngestaInput {
  fileReader: IFileReader;
  userId: string;
  password?: string;
}

/** Sugerencia de categorización por fila — null cuando no hay match o SinCategoria (D-09). */
export interface SugeridoClasificacion {
  bucket: Bucket;
  categoriaId: string | null;
}

/** Una fila del preview (D-08): la transacción de dominio más sus metadatos de dedup/sugerencia. */
export interface PreviewFila {
  rowIndex: number;
  transaccion: Transaccion;
  esDuplicado: boolean;
  sugerido: SugeridoClasificacion | null;
}

/** Resumen agregado del preview (spec PREV-EXT-01). */
export interface PreviewResumen {
  /** Conteo de filas en el archivo (PRE-dedupe, D-05). */
  totalFilas: number;
  /** Cuántas filas son duplicadas. */
  duplicadosDetectados: number;
  /** Cuántas filas serían nuevas si se confirma la ingesta. */
  nuevas: number;
  /**
   * Cómo quedaron repartidas las filas nuevas entre buckets y categorías,
   * con conteos y totales (pantalla «Vista previa» 04). Las duplicadas no
   * cuentan: el commit las omite.
   */
  clasificacion: ResumenClasificacionPreview;
}

/** Salida del preview: read model de aplicación (sin artefactos de persistencia). */
export interface PreviewIngestaResult {
  banco: DetectedBank;
  resumen: PreviewResumen;
  filas: ReadonlyArray<PreviewFila>;
}

/** Unión de errores — subconjunto de ProcessIngestaError (sin dedupe/categorización persistida). */
export type PreviewIngestaError =
  | ExtensionNoPermitidaError
  | BancoNoReconocidoError
  | EstructuraInvalidaError
  | NormalizacionInvalidaError
  | PdfInvalidoError
  | PdfSinTextoError
  | PdfExcedeLimiteError
  | CartolaTarjetaNoSoportadaError
  | PdfProtegidoError
  | EstructuraPdfInvalidaError
  | RangoFechasInvalidoError
  | SinMovimientosError
  | CatalogoIncompletoError
  | CategorizacionFallidaError
  | PersistenciaFallidaError
  | PlanPlusRequeridoError;

/**
 * PreviewIngestaUseCase — orquesta el seam de solo-lectura:
 *   EjecutarPipelineIngesta → findByBanco → (si cuenta) dedup → sugerido
 *
 * CA-04 (design §3): la garantía de "nada se persiste" es de CONSTRUCCIÓN, no
 * de runtime. El constructor acepta EXACTAMENTE los colaboradores sin
 * escritura — NO hay `IAccountRepository` (upsert ausente por tipo), ni
 * `PersistTransactionsUseCase`, ni catalogo escritor. Compárese con
 * `ProcessIngestaUseCase`/`CommitIngestaUseCase`, que sí los inyectan.
 *
 * D-06: `findByBanco` → null → todo esDuplicado:false, reader de existentes NO consultado.
 * D-07: `rangoFechas` + `buscarPorCuentaYRango` + `marcarDuplicados` cuando cuenta existe.
 * D-08: sin 50-cap — se devuelven TODAS las filas del archivo (preview completo).
 * D-09: `sugerido` por fila — SIEMPRE presente hoy (nunca `null`) porque el
 *       catálogo del usuario garantiza una `Desconocido` por bucket antes de
 *       llegar acá (ver #778 abajo); el tipo se mantiene `| null` por
 *       disciplina defensiva de contrato, no porque exista un camino vivo
 *       que lo produzca. `Bucket.SinCategoria` como destino del `sugerido`
 *       fue retirado (issue #778 tramo 5b PR5 — ya no existe en el dominio).
 *       #778: sin match, `sugerido` apunta a la `Desconocido` del bucket por
 *       defecto cuando el usuario la tiene — el MISMO destino que escribiría
 *       `CommitIngestaUseCase` para esa fila (mismo `categoriaPorDefecto`
 *       inyectado a `CategorizarTransaccionUseCase`). El preview no puede
 *       sugerir un destino distinto del que el commit terminará persistiendo.
 *       #778 tramo 3/5: por el mismo motivo, si el catálogo está DISPONIBLE
 *       pero le falta esa `Desconocido`, el preview RECHAZA con
 *       `CatalogoIncompletoError` — el mismo error que el commit — en vez de
 *       mostrar 200 filas cuyo commit fallaría después.
 *       #778 tramo 5a: un catálogo CAÍDO (fallo de infraestructura) TAMBIÉN
 *       rechaza ahora, con `CategorizacionFallidaError` (503) — antes
 *       degradaba mostrando la Ingreso rule sola y `sugerido:null` para el
 *       resto; esa degradación se elimina por el mismo motivo que en
 *       `ProcessIngestaUseCase` (ver su docblock y `apps/api/CLAUDE.md`).
 * D-17: `ITransaccionExistenteReader` recibe descripción ya descifrada — el adapter Prisma
 *       invoca `crypto.decrypt` internamente (load-bearing, ver D-17 en design.md).
 *
 * NUNCA lanza — cualquier excepción de un colaborador se captura y se traduce
 * a Result.fail (pipeline delegado a EjecutarPipelineIngestaUseCase, o
 * catálogo caído/incompleto — tramo 5a/3, sin persistencia en ningún caso).
 */
export class PreviewIngestaUseCase {
  constructor(
    /** US-057 D-01: third caller of the shared front pipeline. */
    private readonly ejecutarPipelineUseCase: EjecutarPipelineIngestaUseCase,
    /** D-05/D-06: read-only sibling of IAccountRepository — no upsert. */
    private readonly accountReader: IAccountReader,
    /** D-07/D-17: reader of existing transactions (with decryption in adapter). */
    private readonly txExistenteReader: ITransaccionExistenteReader,
    /** D-09: catalog for classification suggestions. */
    private readonly catalogoClasificacion: ICatalogoClasificacion,
    /** D-09: per-row classifier — injected (matches ProcessIngestaUseCase pattern, not per-request new). */
    private readonly categorizarTransaccionUseCase: CategorizarTransaccionUseCase,
    private readonly logger: ILogger,
    /** Product events (#389): the outcome of every preview. */
    private readonly emisor: IEmisorEventos,
    /** IMP-24: bank limit of the free plan; the default applies none. */
    private readonly limiteBancos: ILimiteBancos = SIN_LIMITE_BANCOS,
  ) {}

  async execute(
    input: PreviewIngestaInput,
  ): Promise<Result<PreviewIngestaResult, PreviewIngestaError>> {
    const contexto: ContextoPipelineIngesta = {};
    const resultado = await this.ejecutar(input, contexto);
    emitirResultadoIngesta(this.emisor, {
      userId: input.userId,
      etapa: EtapaIngesta.Preview,
      resultado,
      banco: contexto.banco,
      formato: formatoDeLector(input.fileReader),
    });
    return resultado;
  }

  private async ejecutar(
    input: PreviewIngestaInput,
    contexto: ContextoPipelineIngesta,
  ): Promise<Result<PreviewIngestaResult, PreviewIngestaError>> {
    try {
      return await this.runPreview(input, contexto);
    } catch (error) {
      // Defensivo: un colaborador (adapters ExcelJS/pdfjs) puede lanzar en
      // lugar de retornar Result. NUNCA propagamos el mensaje crudo — podría
      // contener datos sensibles (ADR-013).
      return Result.fail(
        new PersistenciaFallidaError(
          'fallo inesperado durante la vista previa de ingesta',
          error instanceof Error ? error : undefined,
        ),
      );
    }
  }

  private async runPreview(
    input: PreviewIngestaInput,
    contexto: ContextoPipelineIngesta,
  ): Promise<Result<PreviewIngestaResult, PreviewIngestaError>> {
    // 1. Shared front pipeline (D-01 — faithful mirror of ProcessIngestaUseCase order)
    const pipelineResult = await this.ejecutarPipelineUseCase.execute(
      {
        fileReader: input.fileReader,
        password: input.password,
      },
      contexto,
    );
    if (pipelineResult.isFail()) {
      return Result.fail(pipelineResult.getError());
    }
    const { banco, estructura, transacciones } = pipelineResult.getValue();

    // IMP-24: checked as soon as the bank is known, before any other read.
    const limite = await this.limiteBancos.verificar(input.userId, banco.banco);
    if (limite.isFail()) {
      return Result.fail(limite.getError());
    }

    // spec PREV-EXT-01: `totalFilas` is the total row count of the normalized
    // set as reported by the structure step — same discrimination as
    // ProcessIngestaUseCase.estructuraResumen. Excel's validator reports its own
    // `totalFilasDatos` (can exceed the normalized count if some rows were
    // dropped downstream); PDF has no pre-normalize count, so it uses
    // `transacciones.length`. `duplicadosDetectados`/`nuevas` still derive from
    // the dedup mask over `transacciones`.
    const totalFilas =
      'paginaInicioTabla' in estructura
        ? transacciones.length
        : estructura.totalFilasDatos;

    // 2. Load catalog — #778 tramo 5a: ya NO es una isla best-effort. Si el
    // catálogo no responde, el preview rechaza igual que rechazaría el
    // commit (mismo motivo que 2b más abajo): mostrar un preview degradado
    // de un archivo cuyo commit terminaría rechazando sería peor que
    // rechazar antes.
    const catalogResult = await this.catalogoClasificacion.findAll(
      input.userId,
    );
    if (catalogResult.isFail()) {
      return Result.fail(catalogResult.getError());
    }
    const patrones = catalogResult.getValue();

    // 2b. Categoría por defecto (#778) — preview solo carga PATRONES (no el
    // catálogo completo de categorías), así que se resuelve vía el port
    // (mismo método que ProcessIngestaUseCase). Un fallo ESTRUCTURAL de esta
    // consulta puntual es la MISMA clase de caída de infraestructura que
    // `findAll` de arriba — mismo rechazo (tramo 5a), no una degradación
    // distinta.
    //
    // Cuando el catálogo SÍ respondió pero la consulta puntual devuelve
    // `null` (#778 tramo 3/5), es un catálogo INCOMPLETO — no una caída — y
    // el preview rechaza con el MISMO error que rechazaría el commit
    // (`CatalogoIncompletoError`): mostrar un preview que el commit no puede
    // honrar sería peor que rechazar antes.
    const categoriaPorDefectoResult =
      await this.catalogoClasificacion.buscarCategoriaPorDefecto(input.userId);
    if (categoriaPorDefectoResult.isFail()) {
      return Result.fail(categoriaPorDefectoResult.getError());
    }
    const categoriaPorDefectoEncontrada = categoriaPorDefectoResult.getValue();
    if (categoriaPorDefectoEncontrada === null) {
      return Result.fail(new CatalogoIncompletoError(BUCKET_POR_DEFECTO));
    }
    const categoriaPorDefecto: CategoriaPorDefecto =
      categoriaPorDefectoEncontrada;

    // 3. Dedup status per row (D-06/D-07)
    const maskResult = await this.buildDedupMask(
      input.userId,
      banco,
      transacciones,
    );
    if (maskResult.isFail()) {
      return Result.fail(maskResult.getError());
    }
    const mask = maskResult.getValue();

    // 4. Build filas — sugerido + esDuplicado per row (D-08: no cap). The
    // same pass feeds the classification summary (buckets → categories),
    // which needs the category NAME that `sugerido` drops.
    const filasClasificadas: FilaClasificadaPreview[] = [];
    const filas: PreviewFila[] = transacciones.map((tx, i) => {
      const { bucket: bucketSugerido, categoria } =
        this.categorizarTransaccionUseCase
          .execute(
            { descripcion: tx.descripcion, cargo: tx.cargo, abono: tx.abono },
            patrones,
            categoriaPorDefecto,
          )
          .getValue();
      filasClasificadas.push({
        rowIndex: i,
        cargo: tx.cargo,
        abono: tx.abono,
        esDuplicado: mask[i],
        bucket: bucketSugerido,
        categoria,
      });

      // D-09: el catálogo garantiza una Desconocido por bucket antes de
      // llegar acá, así que `bucketSugerido` es SIEMPRE un destino real
      // (nunca el retirado Bucket.SinCategoria) — ver docblock de la clase.
      const sugerido: SugeridoClasificacion | null = {
        bucket: bucketSugerido,
        categoriaId: categoria?.id ?? null,
      };

      return {
        rowIndex: i,
        transaccion: tx,
        esDuplicado: mask[i],
        sugerido,
      };
    });

    const duplicadosDetectados = mask.filter(Boolean).length;
    const nuevas = transacciones.length - duplicadosDetectados;

    // Solo conteos + banco (enum) — nunca las transacciones ni userId (ADR-013).
    this.logger.debug('preview-ingesta: preview generated', {
      banco: banco.banco,
      totalFilas,
      duplicadosDetectados,
      nuevas,
    });

    return Result.ok({
      banco,
      resumen: {
        totalFilas,
        duplicadosDetectados,
        nuevas,
        clasificacion: agruparClasificacionPreview(
          filasClasificadas,
          categoriaPorDefecto.id,
        ),
      },
      filas,
    });
  }

  /**
   * buildDedupMask — resolves per-row duplication status.
   *
   * D-06: when `findByBanco` returns null (account does not exist yet), all rows
   * are new → mask is all-false, reader is NOT queried.
   * D-07: when account exists, delegates to `rangoFechas` + `buscarPorCuentaYRango`
   * + `marcarDuplicados` (shared helpers, same natural key as DetectarDuplicadosUseCase).
   */
  private async buildDedupMask(
    userId: string,
    banco: DetectedBank,
    transacciones: ReadonlyArray<Transaccion>,
  ): Promise<Result<boolean[], PersistenciaFallidaError>> {
    if (transacciones.length === 0) {
      return Result.ok([]);
    }

    // D-06: find account by banco (read-only, no upsert)
    const accountResult = await this.accountReader.findByBanco(userId, banco);
    if (accountResult.isFail()) {
      return Result.fail(accountResult.getError());
    }
    const accountData = accountResult.getValue();

    if (accountData === null) {
      // D-06: account does not exist → all rows are new
      return Result.ok(transacciones.map(() => false));
    }

    // D-07: account exists → compute rango and query reader.
    // rangoFechas returns null only for empty input — the length guard above
    // ensures we never reach here empty (same pattern as detectar-duplicados.use-case.ts:62).
    const { desde, hasta } = rangoFechas(transacciones)!;

    const existentesResult = await this.txExistenteReader.buscarPorCuentaYRango(
      accountData.accountId,
      desde,
      hasta,
    );
    if (existentesResult.isFail()) {
      return Result.fail(existentesResult.getError());
    }

    return Result.ok(
      marcarDuplicados(existentesResult.getValue(), transacciones),
    );
  }
}
