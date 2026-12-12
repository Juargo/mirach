import { PeriodoMes } from '../../domain/value-objects/periodo-mes';
import { Bucket } from '../../domain/value-objects/bucket';

/**
 * DetalleBucketRow — proyección de una transacción para el detalle de un
 * bucket (US-017).
 *
 * Sin `bucketId`: el bucket es el input de la consulta, no un campo de
 * salida (KISS — ver design.md). Los montos son BigInt — la serialización a
 * string ocurre solo en el DTO HTTP.
 *
 * `categoria` (US-013 CATAPI-05, US-037/ADR-037 CAT037-06) es el
 * `{id, nombre}` de la fila del usuario ya foldeada — `null` para filas
 * Ingreso o cualquier fila sin categoría asignada (issue #778 tramo 5b:
 * `SinCategoria` ya no existe como bucket), vía el mismo `foldCategoria`
 * (fold-categoria.ts) compartido con PrismaMovimientosMesRepository.
 * `nombre` es `string`: ownership (`WHERE userId`) es la única autoridad de
 * validez, ya no un enum cerrado (D-01). `icono` (categoria-iconografia
 * CATICO-01/MBD-02) viaja AL LADO del fold, no dentro de él — el fold
 * compartido `{id, nombre}` sigue sirviendo a
 * `PrismaMovimientosMesRepository` sin este campo (design.md File Changes).
 */
export interface DetalleBucketRow {
  readonly id: string;
  readonly fecha: Date;
  readonly descripcion: string;
  readonly cargo: bigint;
  readonly abono: bigint;
  readonly banco: string;
  readonly tipoCuenta: string;
  readonly numeroCuenta: string;
  readonly categoria: {
    readonly id: string;
    readonly nombre: string;
    /** El icono curado de la categoría, o `null` cuando no tiene uno propio
     *  (categoria-iconografia CATICO-01/D-04). */
    readonly icono: string | null;
  } | null;
  /** MOV-04: shown with a mark, but counts in no total or percentage. */
  readonly ignorado: boolean;
  /** Rule 15: an overdraft credit, shown with a mark; counts in no total. */
  readonly sobregiro: boolean;
  /** Rule 4: one side of a confirmed own-account transfer, shown with a mark; counts in no total. */
  readonly traspaso: boolean;
}

/**
 * IDetalleBucketReader — port de lectura para el detalle de un bucket (US-017).
 *
 * Narrow port: solo expone la consulta que necesita
 * ObtenerDetalleBucketUseCase (SOLID ISP). NO extiende IMovimientosMesReader
 * — ver design.md, Open design question 1.
 */
export interface IDetalleBucketReader {
  findByPeriodoYBucket(
    userId: string,
    periodo: PeriodoMes,
    bucket: Bucket,
  ): Promise<ReadonlyArray<DetalleBucketRow>>;
}

/** Token de inyección — las interfaces se borran en runtime. */
export const DETALLE_BUCKET_READER = 'IDetalleBucketReader';
