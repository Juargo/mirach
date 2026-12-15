import { BancoNoReconocidoError } from '../../domain/errors/banco-no-reconocido.error';
import { CartolaTarjetaNoSoportadaError } from '../../domain/errors/cartola-tarjeta-no-soportada.error';
import { CatalogoIncompletoError } from '../../domain/errors/catalogo-incompleto.error';
import { CategoriaFueraDeCatalogoError } from '../../domain/errors/categoria-fuera-de-catalogo.error';
import { CategorizacionFallidaError } from '../../domain/errors/categorizacion-fallida.error';
import { EdicionesInvalidasError } from '../../domain/errors/ediciones-invalidas.error';
import { EstructuraInvalidaError } from '../../domain/errors/estructura-invalida.error';
import { EstructuraPdfInvalidaError } from '../../domain/errors/estructura-pdf-invalida.error';
import { ExtensionNoPermitidaError } from '../../domain/errors/extension-no-permitida.error';
import { NormalizacionInvalidaError } from '../../domain/errors/normalizacion-invalida.error';
import { PdfExcedeLimiteError } from '../../domain/errors/pdf-excede-limite.error';
import { PdfInvalidoError } from '../../domain/errors/pdf-invalido.error';
import { PdfProtegidoError } from '../../domain/errors/pdf-protegido.error';
import { PdfSinTextoError } from '../../domain/errors/pdf-sin-texto.error';
import { PersistenciaFallidaError } from '../../domain/errors/persistencia-fallida.error';
import { PlanPlusRequeridoError } from '../../domain/errors/plan-plus-requerido.error';
import { RangoFechasInvalidoError } from '../../domain/errors/rango-fechas-invalido.error';
import { RowIndexFueraDeRangoError } from '../../domain/errors/row-index-fuera-de-rango.error';
import { SinMovimientosError } from '../../domain/errors/sin-movimientos.error';
import { CODIGOS_FALLA_INGESTA } from '../../domain/value-objects/evento-producto';
import type { CommitIngestaError } from '../use-cases/commit-ingesta.use-case';
import { codigoFallaIngesta, formatoDeArchivo } from './eventos-ingesta';

/** An instance without running the constructor: only its class matters. */
const de = (clase: { prototype: object }) =>
  Object.create(clase.prototype) as CommitIngestaError;

describe('codigoFallaIngesta (ADR-011 §2, #389)', () => {
  it.each([
    [ExtensionNoPermitidaError, 'extension_no_permitida'],
    [BancoNoReconocidoError, 'banco_no_reconocido'],
    [EstructuraInvalidaError, 'estructura_invalida'],
    [EstructuraPdfInvalidaError, 'estructura_invalida'],
    [NormalizacionInvalidaError, 'normalizacion_invalida'],
    [PdfInvalidoError, 'pdf_invalido'],
    [PdfSinTextoError, 'pdf_escaneado'],
    [PdfExcedeLimiteError, 'pdf_excede_limite'],
    [PdfProtegidoError, 'pdf_protegido'],
    [CartolaTarjetaNoSoportadaError, 'cartola_tarjeta_no_soportada'],
    [RangoFechasInvalidoError, 'rango_fechas_invalido'],
    [SinMovimientosError, 'sin_movimientos'],
    [EdicionesInvalidasError, 'ediciones_invalidas'],
    [RowIndexFueraDeRangoError, 'ediciones_invalidas'],
    [CategoriaFueraDeCatalogoError, 'ediciones_invalidas'],
    [CatalogoIncompletoError, 'catalogo_incompleto'],
    [CategorizacionFallidaError, 'catalogo_no_disponible'],
    [PlanPlusRequeridoError, 'plan_plus_requerido'],
    [PersistenciaFallidaError, 'error_interno'],
  ] as const)('%o → %s', (clase, codigo) => {
    expect(codigoFallaIngesta(de(clase))).toBe(codigo);
    expect(CODIGOS_FALLA_INGESTA).toContain(codigo);
  });

  it('an unknown error is an internal error', () => {
    expect(codigoFallaIngesta(new Error('x'))).toBe('error_interno');
  });
});

describe('formatoDeArchivo', () => {
  it.each([
    ['cartola.pdf', 'pdf'],
    ['Cartola.PDF', 'pdf'],
    ['movimientos.xlsx', 'xlsx'],
    ['MOVIMIENTOS.XLSX', 'xlsx'],
    ['movimientos.xls', undefined],
    ['sin-extension', undefined],
    ['', undefined],
  ])('%s → %s', (nombre, formato) => {
    expect(formatoDeArchivo(nombre)).toBe(formato);
  });
});
