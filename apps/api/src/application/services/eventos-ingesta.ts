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
import { PlanPlusRequeridoError } from '../../domain/errors/plan-plus-requerido.error';
import { RangoFechasInvalidoError } from '../../domain/errors/rango-fechas-invalido.error';
import { RowIndexFueraDeRangoError } from '../../domain/errors/row-index-fuera-de-rango.error';
import { SinMovimientosError } from '../../domain/errors/sin-movimientos.error';
import type { Result } from '../../shared/result';
import type { IEmisorEventos } from '../ports/emisor-eventos.port';
import type { IFileReader } from '../ports/file-reader.port';
import type { BancoConocido } from '../../domain/value-objects/nombre-banco';
import type { ConteoClasificacion } from '../../domain/value-objects/conteo-clasificacion';
import {
  CodigoFallaIngesta,
  EtapaIngesta,
  FormatoCartola,
  NombreEventoProducto,
} from '../../domain/value-objects/evento-producto';

type ClaseError = abstract new (...args: never[]) => Error;

/**
 * The closed code of each import error, for `ingesta_fallida` (#389). Only the
 * class decides the code: an error's message may name the file and never
 * reaches an event. Anything not listed is an internal error.
 */
const CODIGOS: ReadonlyArray<readonly [ClaseError, CodigoFallaIngesta]> = [
  [ExtensionNoPermitidaError, CodigoFallaIngesta.ExtensionNoPermitida],
  [BancoNoReconocidoError, CodigoFallaIngesta.BancoNoReconocido],
  [EstructuraInvalidaError, CodigoFallaIngesta.EstructuraInvalida],
  [EstructuraPdfInvalidaError, CodigoFallaIngesta.EstructuraInvalida],
  [NormalizacionInvalidaError, CodigoFallaIngesta.NormalizacionInvalida],
  [PdfInvalidoError, CodigoFallaIngesta.PdfInvalido],
  [PdfSinTextoError, CodigoFallaIngesta.PdfEscaneado],
  [PdfExcedeLimiteError, CodigoFallaIngesta.PdfExcedeLimite],
  [PdfProtegidoError, CodigoFallaIngesta.PdfProtegido],
  [
    CartolaTarjetaNoSoportadaError,
    CodigoFallaIngesta.CartolaTarjetaNoSoportada,
  ],
  [RangoFechasInvalidoError, CodigoFallaIngesta.RangoFechasInvalido],
  [SinMovimientosError, CodigoFallaIngesta.SinMovimientos],
  [EdicionesInvalidasError, CodigoFallaIngesta.EdicionesInvalidas],
  [RowIndexFueraDeRangoError, CodigoFallaIngesta.EdicionesInvalidas],
  [CategoriaFueraDeCatalogoError, CodigoFallaIngesta.EdicionesInvalidas],
  [CatalogoIncompletoError, CodigoFallaIngesta.CatalogoIncompleto],
  [CategorizacionFallidaError, CodigoFallaIngesta.CatalogoNoDisponible],
  [PlanPlusRequeridoError, CodigoFallaIngesta.PlanPlusRequerido],
];

export function codigoFallaIngesta(error: Error): CodigoFallaIngesta {
  const par = CODIGOS.find(([clase]) => error instanceof clase);
  return par?.[1] ?? CodigoFallaIngesta.ErrorInterno;
}

/** The format of a statement from its file name, or none for another one. */
export function formatoDeArchivo(nombre: string): FormatoCartola | undefined {
  const minusculas = nombre.toLowerCase();
  if (minusculas.endsWith('.pdf')) return FormatoCartola.Pdf;
  if (minusculas.endsWith('.xlsx')) return FormatoCartola.Xlsx;
  return undefined;
}

/** The format of the uploaded file; a reader that throws gives none. */
export function formatoDeLector(
  lector: IFileReader,
): FormatoCartola | undefined {
  try {
    return formatoDeArchivo(lector.getOriginalName());
  } catch {
    return undefined;
  }
}

/**
 * Emits the outcome of a preview or a commit (#389): `ingesta_preview` or
 * `ingesta_confirmada` when it succeeded, `ingesta_fallida` with the code of
 * the error when it failed. A success always knows its bank and format, and a
 * commit its classification counts; if one is missing the event is skipped
 * rather than invented.
 */
export function emitirResultadoIngesta(
  emisor: IEmisorEventos,
  datos: {
    readonly userId: string;
    readonly etapa: EtapaIngesta;
    readonly resultado: Result<unknown, Error>;
    readonly banco: BancoConocido | undefined;
    readonly formato: FormatoCartola | undefined;
    /** Commit only: how the stored rows were classified. */
    readonly conteo?: ConteoClasificacion;
  },
): void {
  const { userId, etapa, resultado, banco, formato, conteo } = datos;
  if (resultado.isFail()) {
    emisor.emitir({
      userId,
      evento: {
        nombre: NombreEventoProducto.IngestaFallida,
        propiedades: {
          etapa,
          codigo: codigoFallaIngesta(resultado.getError()),
          ...(banco === undefined ? {} : { banco }),
          ...(formato === undefined ? {} : { formato }),
        },
      },
    });
    return;
  }
  if (banco === undefined || formato === undefined) return;
  if (etapa === EtapaIngesta.Preview) {
    emisor.emitir({
      userId,
      evento: {
        nombre: NombreEventoProducto.IngestaPreview,
        propiedades: { banco, formato },
      },
    });
    return;
  }
  if (conteo === undefined) return;
  emisor.emitir({
    userId,
    evento: {
      nombre: NombreEventoProducto.IngestaConfirmada,
      propiedades: {
        banco,
        formato,
        movimientos: conteo.movimientos,
        desconocidos: conteo.desconocidos,
      },
    },
  });
}
