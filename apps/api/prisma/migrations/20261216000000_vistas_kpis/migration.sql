-- ADR-011 §1 and §2 (#389, stage 3): the product KPIs as SQL views over
-- "EventoProducto". Additive only (views, no table change): safe to apply
-- before the deploy. Prisma does not model views; nothing in the API reads
-- them. They are the base of the metrics panel (ADM-01) and of the ingestion
-- error report (ADM-03).
--
-- Conventions:
-- - Months are UTC calendar months of `ocurridoEn` (`date_trunc('month', ...)`).
-- - Percentages are 0-100 with one decimal; NULL when the base is zero.
-- - Times are in seconds. App events carry the device clock, server events
--   the server clock: a pair in the wrong order (a fast or slow device) is
--   skipped, never counted as a negative time.
-- - A cohort only counts once its window has passed: an account created
--   yesterday cannot have failed its 7-day activation yet.
-- - Accounts created before the server events existed (#393) have no
--   `cuenta_creada` and are not in any cohort.
--
-- security_invoker (PostgreSQL 15+): the view runs with the permissions of
-- whoever queries it, so the RLS of "EventoProducto" (#105) still denies the
-- Supabase anon and authenticated roles. Without it a view reads as its
-- owner and would expose the events through the Data API.

-- Activation: % of new accounts that confirm their first statement within 7
-- days, by the month the account was created.
CREATE VIEW "kpi_activacion" WITH (security_invoker = true) AS
WITH cuentas AS (
  SELECT "userId", MIN("ocurridoEn") AS creada
  FROM "EventoProducto"
  WHERE "nombre" = 'cuenta_creada'
  GROUP BY "userId"
),
activadas AS (
  SELECT
    c.creada,
    EXISTS (
      SELECT 1 FROM "EventoProducto" e
      WHERE e."userId" = c."userId"
        AND e."nombre" = 'ingesta_confirmada'
        AND e."ocurridoEn" >= c.creada
        AND e."ocurridoEn" < c.creada + INTERVAL '7 days'
    ) AS activada
  FROM cuentas c
  WHERE c.creada <= now() - INTERVAL '7 days'
)
SELECT
  date_trunc('month', creada) AS mes,
  COUNT(*) AS cuentas_nuevas,
  COUNT(*) FILTER (WHERE activada) AS activadas,
  ROUND(100.0 * COUNT(*) FILTER (WHERE activada) / NULLIF(COUNT(*), 0), 1) AS porcentaje
FROM activadas
GROUP BY 1;

-- Onboarding time (PER-01): from `cuenta_creada` to the first `resumen_visto`
-- with data, by the month the account was created. Accounts that never saw a
-- month with data are counted apart.
CREATE VIEW "kpi_tiempo_onboarding" WITH (security_invoker = true) AS
WITH cuentas AS (
  SELECT "userId", MIN("ocurridoEn") AS creada
  FROM "EventoProducto"
  WHERE "nombre" = 'cuenta_creada'
  GROUP BY "userId"
),
tiempos AS (
  SELECT
    c.creada,
    EXTRACT(EPOCH FROM (
      SELECT MIN(e."ocurridoEn") FROM "EventoProducto" e
      WHERE e."userId" = c."userId"
        AND e."nombre" = 'resumen_visto'
        AND (e."propiedades"->>'conDatos')::boolean
        AND e."ocurridoEn" >= c.creada
    ) - c.creada) AS segundos
  FROM cuentas c
)
SELECT
  date_trunc('month', creada) AS mes,
  COUNT(*) AS cuentas_nuevas,
  COUNT(segundos) AS con_resumen,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY segundos) AS mediana_segundos
FROM tiempos
GROUP BY 1;

-- Time to understand the month (RNF-USA-003, SOP-03): from each
-- `ingesta_confirmada` to the next `resumen_visto` of the same account within
-- an hour, plus the "¿te sirvió?" answers of that month.
CREATE VIEW "kpi_tiempo_entender_mes" WITH (security_invoker = true) AS
WITH confirmaciones AS (
  SELECT
    date_trunc('month', i."ocurridoEn") AS mes,
    EXTRACT(EPOCH FROM (
      SELECT MIN(r."ocurridoEn") FROM "EventoProducto" r
      WHERE r."userId" = i."userId"
        AND r."nombre" = 'resumen_visto'
        AND r."ocurridoEn" >= i."ocurridoEn"
        AND r."ocurridoEn" < i."ocurridoEn" + INTERVAL '1 hour'
    ) - i."ocurridoEn") AS segundos
  FROM "EventoProducto" i
  WHERE i."nombre" = 'ingesta_confirmada'
),
tiempos AS (
  SELECT
    mes,
    COUNT(*) AS confirmaciones,
    COUNT(segundos) AS con_resumen,
    percentile_cont(0.5) WITHIN GROUP (ORDER BY segundos) AS mediana_segundos
  FROM confirmaciones
  GROUP BY mes
),
respuestas AS (
  SELECT
    date_trunc('month', "ocurridoEn") AS mes,
    COUNT(*) AS respuestas,
    COUNT(*) FILTER (WHERE "propiedades"->>'respuesta' = 'si') AS respuestas_si
  FROM "EventoProducto"
  WHERE "nombre" = 'respuesta_te_sirvio'
  GROUP BY 1
)
SELECT
  COALESCE(t.mes, r.mes) AS mes,
  COALESCE(t.confirmaciones, 0) AS confirmaciones,
  COALESCE(t.con_resumen, 0) AS con_resumen,
  t.mediana_segundos,
  COALESCE(r.respuestas, 0) AS respuestas,
  COALESCE(r.respuestas_si, 0) AS respuestas_si,
  ROUND(100.0 * r.respuestas_si / NULLIF(r.respuestas, 0), 1) AS porcentaje_si
FROM tiempos t
FULL JOIN respuestas r ON r.mes = t.mes;

-- 30-day retention: % of accounts active on days 28 to 35 after being created
-- (they open the summary or upload a statement), by the month the account
-- was created.
CREATE VIEW "kpi_retencion_30_dias" WITH (security_invoker = true) AS
WITH cuentas AS (
  SELECT "userId", MIN("ocurridoEn") AS creada
  FROM "EventoProducto"
  WHERE "nombre" = 'cuenta_creada'
  GROUP BY "userId"
),
activas AS (
  SELECT
    c.creada,
    EXISTS (
      SELECT 1 FROM "EventoProducto" e
      WHERE e."userId" = c."userId"
        AND e."nombre" IN ('resumen_visto', 'ingesta_preview', 'ingesta_confirmada')
        AND e."ocurridoEn" >= c.creada + INTERVAL '28 days'
        AND e."ocurridoEn" < c.creada + INTERVAL '36 days'
    ) AS activa
  FROM cuentas c
  WHERE c.creada <= now() - INTERVAL '36 days'
)
SELECT
  date_trunc('month', creada) AS mes,
  COUNT(*) AS cuentas_nuevas,
  COUNT(*) FILTER (WHERE activa) AS activas,
  ROUND(100.0 * COUNT(*) FILTER (WHERE activa) / NULLIF(COUNT(*), 0), 1) AS porcentaje
FROM activas
GROUP BY 1;

-- Ingestion success (RNF-FIA-001): successful previews over preview attempts,
-- by month, bank and format. A failure before the bank was detected has a
-- NULL bank. Every failure counts as an attempt; `kpi_fallas_ingesta` splits
-- them by code.
CREATE VIEW "kpi_exito_ingesta" WITH (security_invoker = true) AS
SELECT
  date_trunc('month', "ocurridoEn") AS mes,
  "propiedades"->>'banco' AS banco,
  "propiedades"->>'formato' AS formato,
  COUNT(*) AS intentos,
  COUNT(*) FILTER (WHERE "nombre" = 'ingesta_preview') AS exitosas,
  ROUND(100.0 * COUNT(*) FILTER (WHERE "nombre" = 'ingesta_preview') / NULLIF(COUNT(*), 0), 1) AS porcentaje
FROM "EventoProducto"
WHERE "nombre" = 'ingesta_preview'
   OR ("nombre" = 'ingesta_fallida' AND "propiedades"->>'etapa' = 'preview')
GROUP BY 1, 2, 3;

-- Ingestion failures by month, stage, bank, format and code (ADM-03).
CREATE VIEW "kpi_fallas_ingesta" WITH (security_invoker = true) AS
SELECT
  date_trunc('month', "ocurridoEn") AS mes,
  "propiedades"->>'etapa' AS etapa,
  "propiedades"->>'banco' AS banco,
  "propiedades"->>'formato' AS formato,
  "propiedades"->>'codigo' AS codigo,
  COUNT(*) AS fallas
FROM "EventoProducto"
WHERE "nombre" = 'ingesta_fallida'
GROUP BY 1, 2, 3, 4, 5;

-- Classification quality: % of the spending movements stored that landed in
-- "Desconocido", from the counts `ingesta_confirmada` carries since #389
-- stage 3 (an older event without them is left out).
CREATE VIEW "kpi_calidad_clasificacion" WITH (security_invoker = true) AS
SELECT
  date_trunc('month', "ocurridoEn") AS mes,
  COUNT(*) AS confirmaciones,
  SUM(("propiedades"->>'movimientos')::int) AS movimientos,
  SUM(("propiedades"->>'desconocidos')::int) AS desconocidos,
  ROUND(100.0 * SUM(("propiedades"->>'desconocidos')::int)
    / NULLIF(SUM(("propiedades"->>'movimientos')::int), 0), 1) AS porcentaje
FROM "EventoProducto"
WHERE "nombre" = 'ingesta_confirmada'
  AND "propiedades"->>'movimientos' IS NOT NULL
GROUP BY 1;
