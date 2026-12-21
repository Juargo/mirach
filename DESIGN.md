# Design System: Mirach

## Overview
**Creative North Star: "Precisión legible"**
Una app financiera densa y estructurada que se comporta como un instrumento de precisión, sin castigar la vista.

La fuente de verdad de los valores es `design/tokens.json`: un cambio de color, tipografía o espaciado se hace ahí. Figma ya no se usa; los valores de `tokens.json` salieron del archivo «Mirach-UI», pero hoy mandan sobre él. Las apps nativas no escriben colores a mano: consumen código generado desde ese archivo (`apps/ios/scripts/generate-tokens.sh`, `apps/android/scripts/generate-tokens.sh`), y CI falla si el generado quedó desactualizado.

Hay dos temas, claro y oscuro. Las apps siguen el tema del sistema; no hay selector dentro de la app.

| Tema | Fondo | Tarjeta | Tinta | Tinta secundaria | Borde |
|---|---|---|---|---|---|
| Claro | `#faf7f2` | `#f2ede4` | `#26211b` | `#6e665c` | `#e3dccf` |
| Oscuro | `#1f1c18` | `#2a2621` | `#f0ebe3` | `#b3a999` | `#484139` |

**Key Characteristics:**
- Todo color es un token con valor en ambos temas; ningún componente decide un color según el tema.
- La paleta es «Arena»: fondos cálidos de papel y un acento tierra. La acción primaria usa ese acento como relleno (`primary`: `#7a4a28` en claro, `#dba779` en oscuro) y `primary-foreground` como texto encima (`#ffffff` en claro, `#1f1c18` en oscuro). Es el único color de acento; no se usa en buckets ni en el semáforo.
- Contraste mínimo en ambos temas: WCAG 2.x AA (texto 4.5:1, elementos no textuales 3:1). Lo verifica `scripts/check-design-tokens.mjs` (`pnpm design:check`), que corre en CI junto con la paridad entre temas. Hoy tiene una excepción conocida: texto de fondo sobre el relleno de Ahorro en claro (3.28:1).
- Tipografía: Inter es la única familia; las dos apps la empaquetan (Regular, Medium, SemiBold, Bold) y la fuente del sistema es solo fallback. Todas las cifras, fechas y montos usan dígitos tabulares (`tnum`). La landing es la única excepción (ver "Excepción tipográfica de la landing").
- Bordes de 1px nítidos en lugar de contenedores flotantes, sin sombras.
- Esquinas cuadradas: el único radio es `radius.base = 0`.

## Color semántico

| Token | Claro | Oscuro |
|---|---|---|
| `bucket.necesidades` | `#3c5a80` | `#7f9fcb` |
| `bucket.gustos` | `#7b61a8` | `#a891d6` |
| `bucket.ahorro` | `#009b7d` | `#2fbf9a` |
| `estado.bien` | `#1f8a4c` | `#4fbf7f` |
| `estado.cerca` | `#b7791f` | `#e2a64e` |
| `estado.sobre` | `#c0392b` | `#f0786b` |

- **Buckets:** Necesidades azul acero (50%), Gustos violeta (30%; el API todavía lo nombra `Deseos`) y Ahorro jade (20%). Son solo relleno, nunca texto. Ahorro como texto usa `bucket.ahorro-text`.
- **Semáforo:** los estados se muestran como Bien, Cerca y Fuera. `estado.bien` y `estado.cerca` son marca y relleno, no texto; como texto se usan `estado.bien-text` y `estado.cerca-text`. `estado.sobre` sirve también como texto.
- **Error vs. destructivo:** el texto de error usa `feedback.error-text`; `destructive` es solo relleno, con `primary-foreground` encima.
- El jade de Ahorro y el verde de ingresos nunca van juntos dentro de un mismo conjunto de categorías.
- **El color nunca va solo:** todo bucket lleva etiqueta o fila de leyenda. La separación para daltonismo se midió sobre la paleta anterior y no se volvió a medir con esta; no quitar esa codificación secundaria sin medirla.

## Excepción tipográfica de la landing
- `apps/landing` no usa Inter: el cuerpo va en DM Sans y los títulos en Plus Jakarta Sans, con tinta `#022030`. Los tokens son `--font-sans`, `--font-display` y `--color-on-surface` en `apps/landing/src/styles/theme.css`.
- La excepción vale solo para la landing. `apps/ios` y `apps/android` siguen en Inter; no propagar esta tipografía a las apps.
