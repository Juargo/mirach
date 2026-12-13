import { ObtenerDetalleBucketResult } from '../../../application/use-cases/obtener-detalle-bucket.use-case';

/**
 * DetalleBucketTransaccionDto — forma HTTP de una transacción en el detalle
 * de un bucket (US-017).
 *
 * cargo/abono son STRING (String(bigint)) — nunca number, evita pérdida de
 * precisión para valores > Number.MAX_SAFE_INTEGER. fecha como ISO-8601 UTC
 * completo via toISOString() — convención bloqueada (ver movimiento-mes.dto.ts).
 *
 * `categoria` (US-013 CATAPI-05) es `{ id, nombre } | null` ya foldeado —
 * `null` para filas Ingreso o cualquier fila sin categoría asignada (issue
 * #778 tramo 5b: `SinCategoria` ya no existe como bucket). Campo aditivo,
 * no rompe contrato existente.
 */
export interface DetalleBucketTransaccionDto {
  readonly id: string;
  readonly fecha: string;
  readonly descripcion: string;
  readonly cargo: string;
  readonly abono: string;
  readonly banco: string;
  readonly tipoCuenta: string;
  readonly numeroCuenta: string;
  readonly categoria: { readonly id: string; readonly nombre: string } | null;
  /** MOV-04: shown with a mark, counts in no total. */
  readonly ignorado: boolean;
  /** Rule 15: an overdraft credit, shown with a mark, counts in no total. */
  readonly sobregiro: boolean;
  /** Rule 4: one side of an own-account transfer, shown with a mark, counts in no total. */
  readonly traspaso: boolean;
}

/**
 * DetalleBucketDto — contrato HTTP de GET /api/buckets/:bucket en caso de éxito.
 *
 * bucket: refleja el valor validado (echo, no el raw input).
 * transacciones: lista plana (MVP) — sin agrupación por comercio.
 */
export interface DetalleBucketDto {
  readonly periodo: string;
  readonly bucket: string;
  readonly transacciones: ReadonlyArray<DetalleBucketTransaccionDto>;
}

/**
 * Mapea el resultado del use case al contrato HTTP.
 * Vive en infrastructure/http porque conoce la forma exacta del JSON de respuesta.
 * Application no sabe nada de HTTP ni de DTOs.
 */
export function aDetalleBucketDto(
  data: ObtenerDetalleBucketResult,
): DetalleBucketDto {
  return {
    periodo: data.periodo,
    bucket: data.bucket,
    transacciones: data.transacciones.map((tx) => ({
      id: tx.id,
      fecha: tx.fecha.toISOString(),
      descripcion: tx.descripcion,
      cargo: String(tx.cargo),
      abono: String(tx.abono),
      banco: tx.banco,
      tipoCuenta: tx.tipoCuenta,
      numeroCuenta: tx.numeroCuenta,
      // Explicit projection: the shared port row also carries `icono` (MBD-02),
      // which is not part of this flat contract (US-017).
      categoria: tx.categoria
        ? { id: tx.categoria.id, nombre: tx.categoria.nombre }
        : null,
      ignorado: tx.ignorado,
      sobregiro: tx.sobregiro,
      traspaso: tx.traspaso,
    })),
  };
}
