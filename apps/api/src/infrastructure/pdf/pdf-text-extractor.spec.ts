import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, vi } from 'vitest';
import { PdfTextExtractor } from './pdf-text-extractor';
import { PdfInvalidoError } from '../../domain/errors/pdf-invalido.error';
import { PdfSinTextoError } from '../../domain/errors/pdf-sin-texto.error';
import { PdfProtegidoError } from '../../domain/errors/pdf-protegido.error';
import { PdfExcedeLimiteError } from '../../domain/errors/pdf-excede-limite.error';

const fixturesDir = join(__dirname, '../../../test/fixtures/pdf');

// Debe coincidir EXACTAMENTE con `PASSWORD_FIXTURE` en
// `test/fixtures/pdf/generar-protegida-test.ts`. No se importa ese módulo
// directamente porque tiene un efecto secundario de módulo (regenera el
// fixture en disco al cargarse) — no deseable como side-effect de un
// import en un archivo de test.
const PASSWORD_FIXTURE = 'clave-fixture-pdf-protegido-2026'; // gitleaks:allow — fixture de test, no es un secreto

/** A minimal valid PDF with `paginas` pages, each one holding one word. */
function pdfConPaginas(paginas: number): Buffer {
  const objetos: string[] = [];
  const kids: string[] = [];
  // 1: catalog, 2: pages, 3: font; each page takes two objects after them.
  for (let i = 0; i < paginas; i++) {
    const pagina = 4 + i * 2;
    kids.push(`${pagina} 0 R`);
    const contenido = `BT /F1 12 Tf 72 720 Td (pagina${i + 1}) Tj ET`;
    objetos[pagina] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] ` +
      `/Resources << /Font << /F1 3 0 R >> >> /Contents ${pagina + 1} 0 R >>`;
    objetos[pagina + 1] =
      `<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`;
  }
  objetos[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objetos[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${paginas} >>`;
  objetos[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (let n = 1; n < objetos.length; n++) {
    offsets[n] = pdf.length;
    pdf += `${n} 0 obj\n${objetos[n]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objetos.length}\n0000000000 65535 f \n`;
  for (let n = 1; n < objetos.length; n++) {
    pdf += `${String(offsets[n]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objetos.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

describe('PdfTextExtractor', () => {
  it('extrae tokens de texto (str/x/y/page) desde un PDF real (bancoestado)', async () => {
    const buffer = await readFile(
      join(fixturesDir, 'bancoestado-cartola-test.pdf'),
    );
    const extractor = new PdfTextExtractor();

    const result = await extractor.extract(
      buffer,
      'bancoestado-cartola-test.pdf',
    );

    expect(result.isOk()).toBe(true);
    const tokens = result.getValue();
    expect(tokens.length).toBeGreaterThan(0);
    for (const token of tokens.slice(0, 5)) {
      expect(typeof token.str).toBe('string');
      expect(typeof token.x).toBe('number');
      expect(typeof token.y).toBe('number');
      expect(typeof token.page).toBe('number');
    }
    // 2 páginas concatenadas (ver reference targets del spec PDF-03).
    expect(tokens.some((t) => t.page === 2)).toBe(true);
  });

  it('retorna Fail(PdfInvalidoError) para un buffer corrupto/no-PDF, sin colgar el proceso', async () => {
    const buffer = Buffer.from('esto no es un pdf, son bytes cualquiera 12345');
    const extractor = new PdfTextExtractor();

    const result = await extractor.extract(buffer, 'corrupto.pdf');

    expect(result.isFail()).toBe(true);
    expect(result.getError()).toBeInstanceOf(PdfInvalidoError);
  });

  it('retorna Fail(PdfSinTextoError) para un PDF válido sin texto extraíble', async () => {
    const buffer = await readFile(join(fixturesDir, 'sin-texto-test.pdf'));
    const extractor = new PdfTextExtractor();

    const result = await extractor.extract(buffer, 'sin-texto-test.pdf');

    expect(result.isFail()).toBe(true);
    expect(result.getError()).toBeInstanceOf(PdfSinTextoError);
  });

  describe('PDF protegido con password (D-04)', () => {
    // Constant-pin / alarm test: si un upgrade de pdfjs-dist cambia la forma
    // de PasswordResponses, este test falla RUIDOSAMENTE señalando a la
    // librería, no a nuestro código (design.md D-04).
    it('PasswordResponses.NEED_PASSWORD y .INCORRECT_PASSWORD son numéricos y distintos', async () => {
      const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');

      expect(typeof pdfjsLib.PasswordResponses.NEED_PASSWORD).toBe('number');
      expect(typeof pdfjsLib.PasswordResponses.INCORRECT_PASSWORD).toBe(
        'number',
      );
      expect(pdfjsLib.PasswordResponses.NEED_PASSWORD).not.toBe(
        pdfjsLib.PasswordResponses.INCORRECT_PASSWORD,
      );
    });

    it('retorna Fail(PdfProtegidoError "requiere-password") sin password', async () => {
      const buffer = await readFile(join(fixturesDir, 'protegida-test.pdf'));
      const extractor = new PdfTextExtractor();

      const result = await extractor.extract(buffer, 'protegida-test.pdf');

      expect(result.isFail()).toBe(true);
      const error = result.getError();
      expect(error).toBeInstanceOf(PdfProtegidoError);
      expect((error as PdfProtegidoError).motivo).toBe('requiere-password');
    });

    it('retorna Fail(PdfProtegidoError "password-incorrecta") con password incorrecta', async () => {
      const buffer = await readFile(join(fixturesDir, 'protegida-test.pdf'));
      const extractor = new PdfTextExtractor();

      const result = await extractor.extract(
        buffer,
        'protegida-test.pdf',
        'esta-password-es-incorrecta',
      );

      expect(result.isFail()).toBe(true);
      const error = result.getError();
      expect(error).toBeInstanceOf(PdfProtegidoError);
      expect((error as PdfProtegidoError).motivo).toBe('password-incorrecta');
    });

    it('retorna Ok(tokens) con la password correcta', async () => {
      const buffer = await readFile(join(fixturesDir, 'protegida-test.pdf'));
      const extractor = new PdfTextExtractor();

      const result = await extractor.extract(
        buffer,
        'protegida-test.pdf',
        PASSWORD_FIXTURE,
      );

      expect(result.isOk()).toBe(true);
      const tokens = result.getValue();
      const texto = tokens.map((token) => token.str).join('');
      expect(texto).toBe('PDF PROTEGIDO FIXTURE');
    });

    // Negative regression (over-capture guard): un buffer corrupto (no
    // cifrado) debe seguir cayendo en PdfInvalidoError, nunca en la nueva
    // rama de detección de password.
    it('un buffer corrupto (no cifrado) sigue retornando PdfInvalidoError, no PdfProtegidoError', async () => {
      const buffer = Buffer.from(
        'esto no es un pdf, son bytes cualquiera 12345',
      );
      const extractor = new PdfTextExtractor();

      const result = await extractor.extract(buffer, 'corrupto.pdf');

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(PdfInvalidoError);
    });

    // PDF-06, escenario "A password supplied for an unprotected PDF is
    // harmless". Lo exige el spec con un MUST y su propio Given/When/Then,
    // pero no tenía cobertura en ninguna capa (hallazgo F1 de sdd-verify).
    //
    // Es el comportamiento documentado de pdfjs —ignora una password que no
    // hace falta— pero justamente por venir de la librería es lo que un
    // upgrade puede cambiar sin avisar. Se compara contra la extracción SIN
    // password en vez de contra un literal: así el test sigue siendo válido
    // aunque el fixture cambie de contenido.
    it('una password en un PDF NO cifrado es inocua: mismos tokens que sin password', async () => {
      const buffer = await readFile(
        join(fixturesDir, 'bancoestado-cartola-test.pdf'),
      );
      const extractor = new PdfTextExtractor();

      const sinPassword = await extractor.extract(buffer, 'cartola.pdf');
      const conPassword = await extractor.extract(
        buffer,
        'cartola.pdf',
        'una-password-que-nadie-pidió',
      );

      expect(sinPassword.isOk()).toBe(true);
      expect(conPassword.isOk()).toBe(true);
      expect(conPassword.getValue()).toEqual(sinPassword.getValue());
    });

    // Never-leak (D-07 capa 2): el mensaje de error jamás debe contener la
    // password entregada, aunque sea incorrecta — una futura edición que
    // reenvíe el mensaje crudo de pdfjs debe hacer fallar este test.
    it('el mensaje de error nunca contiene la password entregada (D-07)', async () => {
      const buffer = await readFile(join(fixturesDir, 'protegida-test.pdf'));
      const extractor = new PdfTextExtractor();
      const passwordIncorrectaYDistintiva = 'password-incorrecta-marcador-xyz';

      const result = await extractor.extract(
        buffer,
        'protegida-test.pdf',
        passwordIncorrectaYDistintiva,
      );

      expect(result.isFail()).toBe(true);
      expect(result.getError().message).not.toContain(
        passwordIncorrectaYDistintiva,
      );
    });
  });

  describe('fallo de resolución del import dinámico de pdfjs-dist', () => {
    afterEach(() => {
      vi.doUnmock('pdfjs-dist/legacy/build/pdf.mjs');
      vi.resetModules();
    });

    it('retorna Fail(PdfInvalidoError) en vez de rechazar/lanzar cuando el import() dinámico falla', async () => {
      // Simula el módulo ESM-only no resolviendo (build roto, paquete
      // faltante, etc) — este `import()` vive DENTRO del try/catch de
      // `extract()`, así que su fallo debe traducirse a Result.fail igual
      // que cualquier otro fallo de carga (nunca debe rechazar la promesa
      // de `extract()` ni propagar la excepción cruda).
      vi.resetModules();
      vi.doMock('pdfjs-dist/legacy/build/pdf.mjs', () => {
        throw new Error('resolución de módulo simulada como rota');
      });

      // `resetModules` fuerza recargar todo el grafo de dependencias, así
      // que también reimportamos `PdfInvalidoError` desde ESE mismo grafo
      // fresco — comparar con la clase importada estáticamente arriba
      // fallaría el `instanceof` por identidad de módulo duplicada, no por
      // un bug real del código bajo prueba.
      const { PdfTextExtractor: PdfTextExtractorConImportRoto } =
        await import('./pdf-text-extractor.js');
      const { PdfInvalidoError: PdfInvalidoErrorFresco } =
        await import('../../domain/errors/pdf-invalido.error.js');
      const extractor = new PdfTextExtractorConImportRoto();
      const buffer = Buffer.from('no llega a leerse: el import falla antes');

      const result = await extractor.extract(buffer, 'cualquiera.pdf');

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(PdfInvalidoErrorFresco);
    });
  });
  describe('reading limits (ADR-009 §3, #148)', () => {
    it('reads a PDF with exactly 50 pages, the default page limit', async () => {
      const result = await new PdfTextExtractor().extract(
        pdfConPaginas(50),
        'cincuenta.pdf',
      );

      expect(result.isOk()).toBe(true);
      expect(result.getValue().some((t) => t.page === 50)).toBe(true);
    });

    it('rejects a PDF with 51 pages with PdfExcedeLimiteError "paginas"', async () => {
      const result = await new PdfTextExtractor().extract(
        pdfConPaginas(51),
        'enorme.pdf',
      );

      expect(result.isFail()).toBe(true);
      const error = result.getError();
      expect(error).toBeInstanceOf(PdfExcedeLimiteError);
      expect((error as PdfExcedeLimiteError).limite).toBe('paginas');
      expect(error.message).toContain('enorme.pdf');
    });

    it('rejects a PDF whose reading passes the time limit with PdfExcedeLimiteError "tiempo"', async () => {
      // Each reading of the clock moves it 4 s forward: the limit of 10 s
      // passes while the pages are still being read.
      let reloj = 0;
      const extractor = new PdfTextExtractor({
        ahora: () => (reloj += 4_000),
      });

      const result = await extractor.extract(pdfConPaginas(5), 'lento.pdf');

      expect(result.isFail()).toBe(true);
      const error = result.getError();
      expect(error).toBeInstanceOf(PdfExcedeLimiteError);
      expect((error as PdfExcedeLimiteError).limite).toBe('tiempo');
    });

    it('reads the whole PDF when the clock stays within the time limit', async () => {
      let reloj = 0;
      const extractor = new PdfTextExtractor({ ahora: () => (reloj += 1_000) });

      const result = await extractor.extract(pdfConPaginas(5), 'normal.pdf');

      expect(result.isOk()).toBe(true);
      expect(result.getValue().map((t) => t.str)).toContain('pagina5');
    });
  });
});
