/**
 * IconoCategoria — value object (allowlist curada) para el ícono lucide de
 * una `Categoria` (categoria-iconografia, ADR-045 D-01/D-02).
 *
 * `ICONOS_CATEGORIA` es la ÚNICA autoridad de validez de un `icono` — un
 * nombre real de la librería lucide que no está en esta lista se rechaza
 * exactamente igual que cualquier otro string (CATICO-01). Los 24 valores
 * son el set de CLA-11 (23-10-2026), en su orden, como identificador
 * kebab-case de lucide (no PascalCase, no emoji — ADR-027).
 * Es la lista que las apps OFRECEN en su selector; la plantilla solo usa
 * valores de aquí.
 *
 * Vive en `domain` (no en `application`, a diferencia de los buckets
 * asignables `['Necesidades', 'Deseos', 'Ahorro']` de
 * `crear-categoria.use-case.ts`) porque este vocabulario lo consumen DOS
 * use cases (crear/actualizar) **y** la plantilla de infraestructura
 * (`catalogo-template.ts`) — infra puede importar de domain (ADR-005), así
 * que una sola fuente aquí evita triplicar la lista.
 */
export const ICONOS_CATEGORIA = [
  'shopping-cart', // Carro
  'car', // Auto
  'bus', // Bus
  'pill', // Cruz
  'heart-pulse', // Corazón
  'house', // Casa
  'zap', // Ampolleta
  'credit-card', // Tarjeta
  'shopping-bag', // Bolsa
  'package', // Paquete
  'tv', // Pantalla
  'coffee', // Taza
  'utensils', // Cubiertos
  'piggy-bank', // Alcancía
  'trending-up', // Gráfico
  'paw-print', // Pata
  'book', // Libro
  'shirt', // Camiseta
  'plane', // Avión
  'gift', // Regalo
  'smartphone', // Teléfono
  'dumbbell', // Mancuerna
  'arrow-left-right', // Flechas
  'circle-help', // Pregunta
] as const;

/** Nombre lucide kebab-case perteneciente a la allowlist curada. */
export type IconoCategoria = (typeof ICONOS_CATEGORIA)[number];

/**
 * ICONOS_CATEGORIA_RETIRADOS — los valores que CLA-11 sacó del set (issue
 * #159). Ya no se ofrecen, pero se siguen ACEPTANDO al escribir: el selector
 * de versiones de las apps ya publicadas (iOS 0.3.0) los ofrece todavía, y
 * rechazarlos rompería esas versiones (ADR-005, solo cambios aditivos). Las
 * filas guardadas con ellos no se migran; la API los devuelve tal cual y las
 * apps los siguen dibujando.
 */
export const ICONOS_CATEGORIA_RETIRADOS = [
  'fuel',
  'wifi',
  'graduation-cap',
  'shield',
  'bike',
  'gamepad-2',
] as const;

/** Valor retirado por CLA-11: aceptado al escribir, nunca ofrecido. */
export type IconoCategoriaRetirado =
  (typeof ICONOS_CATEGORIA_RETIRADOS)[number];

/**
 * esIconoCategoria — type guard. `true` solo si `valor` es un string
 * presente en `ICONOS_CATEGORIA` o en `ICONOS_CATEGORIA_RETIRADOS`; cualquier
 * otro tipo, o un string ausente de ambas listas (incluso un nombre lucide
 * real, CATICO-01), es `false`.
 */
export function esIconoCategoria(
  valor: unknown,
): valor is IconoCategoria | IconoCategoriaRetirado {
  return (
    typeof valor === 'string' &&
    ((ICONOS_CATEGORIA as readonly string[]).includes(valor) ||
      (ICONOS_CATEGORIA_RETIRADOS as readonly string[]).includes(valor))
  );
}
