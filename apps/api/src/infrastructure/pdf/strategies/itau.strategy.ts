import { PagedTokens } from '../pdf-text-extractor';
import { coincideAnclaEnToken } from '../anchor-matching';
import { BancoConocido } from '../../../domain/value-objects/nombre-banco';
import { TipoCuentaConocido } from '../../../domain/value-objects/tipo-cuenta';
import { DetectedBank } from '../../../application/ports/bank-detector.port';
import { EstructuraPdfBanco } from './estructura-pdf-banco';

/**
 * Patrón Itaú — PDF ("Cartola Histórica Cuenta corriente"):
 *   - El título "Cartola Histórica Cuenta corriente" llega como un solo
 *     token, y el pie de cada página trae "Itaú Phone y Emergencias
 *     Bancarias". El logo es una imagen: el nombre del banco no aparece como
 *     texto en ningún otro lugar.
 *   - Número de cuenta en el encabezado: "Número de cuenta   : 123456789"
 *     (etiqueta y valor en tokens separados de la misma fila).
 *   - Período con mes abreviado en español y ambas fechas en un solo token:
 *     ": 01-Nov-2026 - 30-Nov-2026". El ancla solo acepta las abreviaturas
 *     que `periodoAIso` sabe convertir: con cualquier otra la cartola se
 *     rechaza por período faltante en vez de inferir un año equivocado.
 *   - Filas de movimiento: "02/11  000000000  Comercio Ficticio Ciudad C
 *     $4.800  $0  $1.454.010". Nº Operación (x≈99) y Saldo (x≥498) quedan
 *     fuera de `rangosX` a propósito.
 *   - Cada fila imprime SIEMPRE las dos columnas de dinero; la que no aplica
 *     trae un "$0" literal, que se lee como 0.
 *   - El saldo anterior y los cuadros "Resumen de Movimientos" y "Resumen de
 *     Saldos" son filas sin fecha: no producen movimientos. Aun así
 *     `anclaFinTabla` corta la tabla en "Resumen de Movimientos".
 *
 * Bandas de dinero (medidas el 2026-12-06 en una cartola real, fuera de este
 * repo): los montos van alineados a la DERECHA en fuente proporcional de
 * 9 pt (5 pt por dígito o "$", 2,5 pt por punto), con borde derecho en
 * x=415,4 (cargos), x=491,0 (abonos) y x=561,2 (saldo). El X de inicio del
 * token retrocede con cada carácter, así que cada banda cubre desde un monto
 * de 14 caracteres ("$9.999.999.999", 62,5 pt) hasta "$0" (10 pt):
 *   - `cargo` [350,412): inicios posibles 352,9 … 405,4.
 *   - `abono` [425,488): inicios posibles 428,5 … 481,0.
 * Quedan 13 pt de zona muerta entre ambas, y el saldo nunca empieza antes de
 * x=498,7, a 10 pt de la banda de abono. Una sola cartola medida: si aparece
 * una variante con otra geometría, el monto cae en zona muerta, la fila
 * queda con el "$0" de la otra columna como único monto y la cartola se
 * rechaza con `MovimientoInvalido` (`SIN_MONTOS`), sin invertir el signo.
 * `TokenSinAsignarSospechoso` no aplica a Itaú: exige las dos columnas
 * vacías y aquí siempre hay un "$0".
 */
export class ItauPdfStrategy {
  private static readonly ANCLA_BANCO = 'Itaú Phone';
  private static readonly ANCLA_CARTOLA = 'Cartola Histórica';
  private static readonly FECHA_PERIODO =
    '\\d{2}-(?:Ene|Feb|Mar|Abr|May|Jun|Jul|Ago|Sep|Oct|Nov|Dic)-\\d{4}';

  matches(tokensPagina1: PagedTokens): boolean {
    return (
      coincideAnclaEnToken(tokensPagina1, ItauPdfStrategy.ANCLA_BANCO) &&
      coincideAnclaEnToken(tokensPagina1, ItauPdfStrategy.ANCLA_CARTOLA)
    );
  }

  extract(tokensPagina1: PagedTokens): DetectedBank {
    const texto = tokensPagina1.map((t) => t.str).join(' ');
    const match = texto.match(/Número de cuenta\s*:\s*(\d+)/i);
    return {
      banco: BancoConocido.Itau,
      tipoCuenta: TipoCuentaConocido.CuentaCorriente,
      numeroCuenta: match ? match[1] : '',
    };
  }

  getEstructura(): EstructuraPdfBanco {
    const fecha = ItauPdfStrategy.FECHA_PERIODO;
    return {
      banco: BancoConocido.Itau,
      anclasEncabezado: [
        ItauPdfStrategy.ANCLA_CARTOLA,
        'Fecha',
        'Movimientos',
        'Cargos',
        'Abonos',
        'Saldo',
      ],
      anclasPeriodo: {
        desde: new RegExp(`Período\\s*:\\s*(${fecha})`, 'i'),
        hasta: new RegExp(`Período\\s*:\\s*${fecha}\\s*-\\s*(${fecha})`, 'i'),
      },
      rangosX: [
        { col: 'fecha', xMin: 35, xMax: 65 },
        { col: 'descripcion', xMin: 170, xMax: 345 },
        { col: 'cargo', xMin: 350, xMax: 412 },
        { col: 'abono', xMin: 425, xMax: 488 },
      ],
      toleranciaY: 2,
      formatoFecha: 'DD/MM',
      fuenteAnio: { kind: 'inferido', desde: 'periodo-inicio' },
      filasIgnoradas: [],
      anclaFinTabla: /Resumen\s+de\s+Movimientos/,
    };
  }
}
