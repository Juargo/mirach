import { Result } from '../../shared/result';
import {
  IPdfBankDetector,
  DetectedBank,
} from '../../application/ports/pdf-bank-detector.port';
import { BancoNoReconocidoError } from '../../domain/errors/banco-no-reconocido.error';
import { PdfInvalidoError } from '../../domain/errors/pdf-invalido.error';
import { PdfSinTextoError } from '../../domain/errors/pdf-sin-texto.error';
import { PdfExcedeLimiteError } from '../../domain/errors/pdf-excede-limite.error';
import { PdfProtegidoError } from '../../domain/errors/pdf-protegido.error';
import { CartolaTarjetaNoSoportadaError } from '../../domain/errors/cartola-tarjeta-no-soportada.error';
import { esEstadoCuentaTarjeta } from './estado-cuenta-tarjeta';
import { PdfTextExtractor } from './pdf-text-extractor';
import { BancoEstadoPdfStrategy } from './strategies/banco-estado.strategy';
import { BancoChilePdfStrategy } from './strategies/banco-chile.strategy';
import { SantanderPdfStrategy } from './strategies/santander.strategy';
import { ItauPdfStrategy } from './strategies/itau.strategy';
import { BciPdfStrategy } from './strategies/bci.strategy';

/**
 * PdfjsBankDetectorService — implementación de IPdfBankDetector.
 *
 * Extrae los tokens de texto vía PdfTextExtractor (único punto de contacto
 * con pdfjs-dist, design.md decisión #2) y ejecuta las estrategias de más
 * específica a más genérica (design.md decisión #6): BancoEstado → Banco de
 * Chile → Santander → Itaú → BCI. Los cuatro primeros siguen el orden de
 * ExcelBankDetectorService; Itaú solo existe en PDF.
 *
 * Solo se evalúan los anclas de la página 1 — todos los bancos ponen su
 * encabezado ahí. Antes de las estrategias se descarta un estado de cuenta de
 * tarjeta de crédito (IMP-02, `estado-cuenta-tarjeta.ts`).
 */
export class PdfjsBankDetectorService implements IPdfBankDetector {
  private readonly extractor = new PdfTextExtractor();
  private readonly strategies = [
    new BancoEstadoPdfStrategy(), // Primero: patrón más específico
    new BancoChilePdfStrategy(),
    new SantanderPdfStrategy(),
    new ItauPdfStrategy(),
    new BciPdfStrategy(), // Último: patrón más genérico
  ];

  async detect(
    buffer: Buffer,
    originalName: string,
    password?: string,
  ): Promise<
    Result<
      DetectedBank,
      | BancoNoReconocidoError
      | PdfInvalidoError
      | PdfSinTextoError
      | PdfExcedeLimiteError
      | PdfProtegidoError
      | CartolaTarjetaNoSoportadaError
    >
  > {
    const extraido = await this.extractor.extract(
      buffer,
      originalName,
      password,
    );
    if (extraido.isFail()) {
      return Result.fail(extraido.getError());
    }

    const tokensPagina1 = extraido.getValue().filter((t) => t.page === 1);

    // IMP-02: a credit card statement is rejected before any bank strategy,
    // so it never ends up as BANCO_NO_RECONOCIDO (or worse, read as a cartola).
    if (esEstadoCuentaTarjeta(tokensPagina1)) {
      return Result.fail(new CartolaTarjetaNoSoportadaError(originalName));
    }

    for (const strategy of this.strategies) {
      if (strategy.matches(tokensPagina1)) {
        return Result.ok(strategy.extract(tokensPagina1));
      }
    }

    return Result.fail(new BancoNoReconocidoError(originalName));
  }
}
