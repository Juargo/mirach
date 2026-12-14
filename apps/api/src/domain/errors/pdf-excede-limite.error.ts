/** Which reading limit the PDF exceeded (ADR-009 §3). */
export type LimitePdfExcedido = 'paginas' | 'tiempo';

/**
 * PdfExcedeLimiteError — error de dominio.
 *
 * Se devuelve cuando un PDF supera el tope de páginas o el tiempo máximo de
 * lectura (ADR-009 §3, RNF-SEC-001, IMP-23). Protege la ingesta de un PDF
 * hecho para dejar el servidor ocupado; una cartola real queda muy por
 * debajo de ambos topes.
 */
export class PdfExcedeLimiteError extends Error {
  constructor(
    nombreArchivo: string,
    readonly limite: LimitePdfExcedido,
  ) {
    super(
      limite === 'paginas'
        ? `El archivo "${nombreArchivo}" tiene demasiadas páginas para ser una cartola.`
        : `El archivo "${nombreArchivo}" tardó demasiado en leerse.`,
    );
    this.name = 'PdfExcedeLimiteError';
  }
}
