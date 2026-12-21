// GENERATED FILE. DO NOT EDIT.
// Source: design/tokens.json. Regenerate with: apps/android/scripts/generate-tokens.sh
// CI fails when this file is out of date (see the `android` job in .github/workflows/ci.yml).

package app.mirachbudget.android.core.design

import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

// region Colors

@Immutable
class BaseColors(
    val background: Color,
    val foreground: Color,
    val card: Color,
    val cardForeground: Color,
    val primary: Color,
    val primaryForeground: Color,
    val mutedForeground: Color,
    val accent: Color,
    val accentForeground: Color,
    val destructive: Color,
    val border: Color,
    val input: Color,
)

@Immutable
class BucketColors(
    val necesidades: Color,
    val gustos: Color,
    val ahorro: Color,
    val ahorroText: Color,
)

@Immutable
class EstadoColors(
    val bien: Color,
    val cerca: Color,
    val sobre: Color,
    val bienText: Color,
    val cercaText: Color,
)

@Immutable
class FeedbackColors(
    val errorText: Color,
    val successText: Color,
    val expenseText: Color,
)

@Immutable
class IngresoColors(
    val text: Color,
)

/** Every Mirach color for one theme. Use: `MirachTheme.colors.bucket.gustos`. */
@Immutable
class MirachPalette(
    val base: BaseColors,
    val bucket: BucketColors,
    val estado: EstadoColors,
    val feedback: FeedbackColors,
    val ingreso: IngresoColors,
)

object MirachPalettes {
    val light = MirachPalette(
        base = BaseColors(
            background = Color(0xFFFAF7F2),
            foreground = Color(0xFF26211B),
            card = Color(0xFFF2EDE4),
            cardForeground = Color(0xFF26211B),
            primary = Color(0xFF7A4A28),
            primaryForeground = Color(0xFFFFFFFF),
            mutedForeground = Color(0xFF6E665C),
            accent = Color(0xFFF2EDE4),
            accentForeground = Color(0xFF26211B),
            destructive = Color(0xFFC0392B),
            border = Color(0xFFE3DCCF),
            input = Color(0xFF8F8676),
        ),
        bucket = BucketColors(
            necesidades = Color(0xFF3C5A80),
            gustos = Color(0xFF7B61A8),
            ahorro = Color(0xFF009B7D),
            ahorroText = Color(0xFF007760),
        ),
        estado = EstadoColors(
            bien = Color(0xFF1F8A4C),
            cerca = Color(0xFFB7791F),
            sobre = Color(0xFFC0392B),
            bienText = Color(0xFF1B7741),
            cercaText = Color(0xFF915F18),
        ),
        feedback = FeedbackColors(
            errorText = Color(0xFFC0392B),
            successText = Color(0xFF1B7741),
            expenseText = Color(0xFF26211B),
        ),
        ingreso = IngresoColors(
            text = Color(0xFF1B7741),
        ),
    )

    val dark = MirachPalette(
        base = BaseColors(
            background = Color(0xFF1F1C18),
            foreground = Color(0xFFF0EBE3),
            card = Color(0xFF2A2621),
            cardForeground = Color(0xFFF0EBE3),
            primary = Color(0xFFDBA779),
            primaryForeground = Color(0xFF1F1C18),
            mutedForeground = Color(0xFFB3A999),
            accent = Color(0xFF2A2621),
            accentForeground = Color(0xFFF0EBE3),
            destructive = Color(0xFFF0786B),
            border = Color(0xFF484139),
            input = Color(0xFF7D7365),
        ),
        bucket = BucketColors(
            necesidades = Color(0xFF7F9FCB),
            gustos = Color(0xFFA891D6),
            ahorro = Color(0xFF2FBF9A),
            ahorroText = Color(0xFF4FD0AD),
        ),
        estado = EstadoColors(
            bien = Color(0xFF4FBF7F),
            cerca = Color(0xFFE2A64E),
            sobre = Color(0xFFF0786B),
            bienText = Color(0xFF5FCA8B),
            cercaText = Color(0xFFE8B462),
        ),
        feedback = FeedbackColors(
            errorText = Color(0xFFF0786B),
            successText = Color(0xFF5FCA8B),
            expenseText = Color(0xFFF0EBE3),
        ),
        ingreso = IngresoColors(
            text = Color(0xFF5FCA8B),
        ),
    )
}

// endregion

// region Copy

/** User-facing labels from `copy.*` in tokens.json. The 30% bucket is "Gustos". */
object MirachCopy {
    object Bucket {
        const val necesidades = "Necesidades"
        const val gustos = "Gustos"
        const val ahorro = "Ahorro"
        const val ingreso = "Ingreso"
    }
    object Estado {
        const val bien = "Bien"
        const val cerca = "Cerca"
        const val sobre = "Fuera"
        const val sinDatos = "Sin datos"
    }
}

// endregion

// region Typography

/** Font family names from `typography.font-family`, in fallback order. Inter is bundled (see MirachTypography.kt). */
object MirachFont {
    val sans: List<String> = listOf("Inter", "system-ui")

    /** OpenType feature required for figures (`typography.figure-features`). */
    const val figureFeatures = "tnum"
}

/** Rule "figures use tabular digits": amounts, dates and counts align in columns. */
fun TextStyle.mirachFigures(): TextStyle = copy(fontFeatureSettings = "tnum")

/** Figma text styles from `typography.text-style.*` (sp, so they follow the system font scale). */
object MirachTextStyles {
    val titulo = TextStyle(fontFamily = InterFontFamily, fontWeight = FontWeight.SemiBold, fontSize = 28.sp, lineHeight = 34.sp)
    val numeroGrande = TextStyle(fontFamily = InterFontFamily, fontWeight = FontWeight.SemiBold, fontSize = 40.sp, lineHeight = 44.sp)
    val cuerpo = TextStyle(fontFamily = InterFontFamily, fontWeight = FontWeight.Normal, fontSize = 16.sp, lineHeight = 24.sp)
    val cuerpoDestacado = TextStyle(fontFamily = InterFontFamily, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 24.sp)
    val boton = TextStyle(fontFamily = InterFontFamily, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 20.sp)
    val etiqueta = TextStyle(fontFamily = InterFontFamily, fontWeight = FontWeight.Medium, fontSize = 13.sp, lineHeight = 16.sp)
    val mini = TextStyle(fontFamily = InterFontFamily, fontWeight = FontWeight.Medium, fontSize = 11.sp, lineHeight = 14.sp)
}

// endregion

// region Radius

/** Corner radii from `radius.*`. Corners are square. */
object MirachRadius {
    val base: Dp = 0.dp
}

// endregion

// region Spacing

/** Spacing scale from `spacing.*`, in dp. */
object MirachSpacing {
    val xs: Dp = 4.dp
    val s: Dp = 8.dp
    val m: Dp = 16.dp
    val l: Dp = 24.dp
    val xl: Dp = 32.dp
}

// endregion
