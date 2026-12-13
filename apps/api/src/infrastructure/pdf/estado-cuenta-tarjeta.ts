import { coincideAnclaEnToken } from './anchor-matching';
import { PagedTokens } from './pdf-text-extractor';

/**
 * Title of a Chilean credit card statement, as ONE page-1 token. The real
 * statements of Banco de Chile, Santander and BCI (checked 2026-12-12) share
 * the CMF format: "ESTADO DE CUENTA NACIONAL DE TARJETA DE CRÉDITO",
 * "ESTADO DE CUENTA EN MONEDA NACIONAL DE TARJETA DE CRÉDITO", and BCI's
 * "... TARJETA DE CREDITO" without the accent.
 *
 * Case-sensitive and anchored on both ends, like the bank anchors
 * (anchor-matching.ts): the Banco de Chile account header "Estado de Cuenta",
 * BCI's letter-spaced legal text and the Santander footer never match.
 * BancoEstado and Itaú statements were not seen; they follow the same CMF
 * format, but that is an assumption.
 */
const TITULO_TARJETA = /^ESTADO DE CUENTA .*DE TARJETA DE CR[ÉE]DITO$/;

/** Second anchor: the credit limit table every card statement prints. */
const ANCLA_CUPO = 'CUPO TOTAL';

/**
 * True when the page-1 tokens belong to a credit card statement. It needs the
 * title AND the "CUPO TOTAL" line, so a stray phrase alone never rejects a
 * valid account statement.
 */
export function esEstadoCuentaTarjeta(tokensPagina1: PagedTokens): boolean {
  const tieneTitulo = tokensPagina1.some((token) =>
    TITULO_TARJETA.test(token.str.trim()),
  );
  return tieneTitulo && coincideAnclaEnToken(tokensPagina1, ANCLA_CUPO);
}
