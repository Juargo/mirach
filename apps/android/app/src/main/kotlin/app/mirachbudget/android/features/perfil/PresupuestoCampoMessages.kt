package app.mirachbudget.android.features.perfil

import app.mirachbudget.android.features.perfil.PerfilViewModel.Failure

/** The words of "Ingreso mensual" (screen 48): neutral Spanish, "tú". */
object IngresoMensualMessages {
    const val ENTRY_ROW = "Ingreso mensual"
    const val TITLE = "Ingreso mensual"
    const val LABEL = "Ingreso mensual"
    const val NOTE = "Con tu ingreso calculamos las metas de cada bloque. Puedes cambiarlo cuando quieras."
    const val SAVE = "Guardar"
    const val LOADING = "Cargando tu ingreso…"

    fun load(failure: Failure): String = PerfilMessages.load(failure)

    fun save(failure: Failure): String = when (failure) {
        Failure.Connection -> PerfilMessages.CONNECTION
        Failure.Server -> "No pudimos guardar el ingreso. Revisa el monto e inténtalo de nuevo."
    }
}

/** The words of "Inicio del mes" (screen 51): neutral Spanish, "tú". */
object InicioMesMessages {
    const val ENTRY_ROW = "Inicio del mes"
    const val TITLE = "Inicio del mes"
    const val PROMPT = "¿Qué día empieza tu mes?"
    const val NOTE = "Al cambiarlo, recalculamos todos tus meses con el día de inicio nuevo."
    const val SAVE = "Guardar"
    const val LOADING = "Cargando tu día de inicio…"

    fun load(failure: Failure): String = PerfilMessages.load(failure)

    fun save(failure: Failure): String = when (failure) {
        Failure.Connection -> PerfilMessages.CONNECTION
        Failure.Server -> "No pudimos guardar el día de inicio. Inténtalo de nuevo en unos segundos."
    }

    /** What a screen reader hears for a day button. */
    fun day(day: Int): String = "Día $day"
}
