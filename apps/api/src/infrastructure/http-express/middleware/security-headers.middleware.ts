import type { RequestHandler } from 'express';

/**
 * Baseline security headers, sent on every response (hand-rolled, no
 * dependency, like the CORS middleware).
 *
 * This API returns JSON to native apps, so most of these headers protect a
 * browser that should never render its responses. They are cheap, and they
 * matter the day a web client exists (ADR-005) or a response is opened in a
 * browser by mistake:
 *
 *   - `Cache-Control: no-store`: responses carry financial data; neither a
 *     shared cache nor the device may keep them.
 *   - `X-Content-Type-Options: nosniff`: the browser must not guess a type.
 *   - `X-Frame-Options` and `frame-ancestors 'none'`: never inside a frame.
 *   - `Content-Security-Policy: default-src 'none'`: nothing loads from a
 *     response rendered as a document.
 *   - `Referrer-Policy: no-referrer`: no URL of this API leaks to another site.
 *   - `Strict-Transport-Security`: browsers ignore it over plain HTTP, so it
 *     is safe to send outside production too.
 *
 * Mounted globally and first, so error responses carry them as well. The one
 * exception is the 404 Express sends for an unknown route: it replaces the
 * policy with its own `default-src 'none'`; `X-Frame-Options` still applies.
 */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

export function createSecurityHeadersMiddleware(): RequestHandler {
  return (_req, res, next) => {
    for (const [nombre, valor] of Object.entries(SECURITY_HEADERS)) {
      res.setHeader(nombre, valor);
    }
    next();
  };
}
