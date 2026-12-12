package app.mirachbudget.android.features.registromanual

import app.mirachbudget.android.core.formatting.Format
import app.mirachbudget.android.features.registromanual.RegistroManualViewModel.Campo
import app.mirachbudget.android.features.registromanual.RegistroManualViewModel.Tipo
import java.time.LocalDate

/**
 * The words of the manual entry flow (screens 06, 07, 41, 42 and 43 of `docs/catalogo/flujos/registro-a-mano.md`),
 * in the neutral Spanish of the rest of the app. The Plus text is the API's own, as on iOS.
 */
object RegistroManualMessages {
    // --- screen 06
    const val ADD_TITLE = "Agregar"
    const val UPLOAD_STATEMENT = "Subir cartola"
    const val ENTER_BY_HAND = "Registrar a mano"

    // --- form (07, 41, 42)
    const val FORM_TITLE = "Registrar a mano"
    const val TYPE_LABEL = "Tipo de movimiento"
    const val AMOUNT = "Monto"
    const val DATE = "Fecha"
    const val DESCRIPTION = "Descripción"
    const val CATEGORY = "Categoría"
    const val CHOOSE_CATEGORY = "Elegir categoría"
    const val CONTINUE = "Continuar"
    const val BACK = "Volver"
    const val DATE_CONFIRM = "Aceptar"
    const val DATE_CANCEL = "Cancelar"
    const val LOADING_CATEGORIES = "Cargando categorías…"
    const val CATEGORIES_FAILED = "No pudimos cargar las categorías."
    const val RETRY = "Reintentar"

    // --- summary (43)
    const val SUMMARY_TITLE = "Revisa antes de guardar"
    const val SAVE = "Guardar movimiento"
    const val EDIT = "Editar"

    // --- after saving
    const val SAVED = "Movimiento guardado"

    // --- validation and failures
    const val AMOUNT_REQUIRED = "Escribe un monto mayor que cero."
    const val AMOUNT_TOO_BIG = "El monto es demasiado grande."
    const val DESCRIPTION_REQUIRED = "Escribe una descripción."
    const val DESCRIPTION_TOO_LONG = "La descripción es demasiado larga."
    const val DATE_FUTURE = "La fecha no puede ser futura."
    const val CATEGORY_REQUIRED = "Elige una categoría."
    const val CATEGORY_GONE = "Esa categoría ya no existe. Elige otra."
    const val PLUS_REQUIRED = "Esta función es parte de Mirach Plus."
    const val SAVE_FAILED = "No pudimos guardar el movimiento. Inténtalo de nuevo."
    const val SAVE_FAILED_CONNECTION = "No pudimos guardar el movimiento. Revisa tu conexión e inténtalo de nuevo."

    /** The longest description the API takes, trimmed (`DESCRIPCION_LARGA`). */
    const val MAX_DESCRIPTION = 500

    fun typeLabel(tipo: Tipo): String = when (tipo) {
        Tipo.Gasto -> "Gasto"
        Tipo.Ingreso -> "Ingreso"
    }

    /** «15 de diciembre de 2026», the way the date shows in the field and the summary. */
    fun date(date: LocalDate): String = "${Format.dayMonth(date)} de ${date.year}"

    /** The summary's amount: «$4.500». The sign comes from the type, in [summaryType]. */
    fun summaryAmount(monto: Long): String = Format.money(monto)

    fun summaryType(tipo: Tipo): String = typeLabel(tipo)

    /** What the server's `code` of a 400 says about [campo]; `null` for a code the app cannot place on a field. */
    fun campoDe(code: String?): Campo? = when (code) {
        "FECHA_FUTURA" -> Campo.Fecha
        "DESCRIPCION_VACIA", "DESCRIPCION_LARGA" -> Campo.Descripcion
        "MONTO_INVALIDO", "MONTO_OVERFLOW", "SIN_MONTOS", "MONTO_NEGATIVO" -> Campo.Monto
        "CATEGORIA_FUERA_DE_CATALOGO", "BUCKET_CATEGORIA_NO_CONCUERDA" -> Campo.Categoria
        else -> null
    }

    /** The text under the field a 400 marked. */
    fun fieldError(code: String?): String? = when (code) {
        "FECHA_FUTURA" -> DATE_FUTURE
        "DESCRIPCION_VACIA" -> DESCRIPTION_REQUIRED
        "DESCRIPCION_LARGA" -> DESCRIPTION_TOO_LONG
        "MONTO_OVERFLOW" -> AMOUNT_TOO_BIG
        "MONTO_INVALIDO", "SIN_MONTOS", "MONTO_NEGATIVO" -> AMOUNT_REQUIRED
        "CATEGORIA_FUERA_DE_CATALOGO", "BUCKET_CATEGORIA_NO_CONCUERDA" -> CATEGORY_GONE
        else -> null
    }
}
