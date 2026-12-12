package app.mirachbudget.android.features.registromanual

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import app.mirachbudget.android.core.design.MirachPrimaryButton
import app.mirachbudget.android.core.design.MirachSecondaryButton
import app.mirachbudget.android.core.design.MirachSpacing
import app.mirachbudget.android.core.design.MirachTheme
import app.mirachbudget.android.core.design.ScreenBar

/** Where the «Agregar» tab is: its two choices (screen 06) or one of the flows they open. Saved by name across rotation. */
enum class AgregarModo {
    Opciones,
    Cartola,
    Manual,
    ;

    companion object {
        fun restore(name: String?): AgregarModo = entries.firstOrNull { it.name == name } ?: Opciones
    }
}

/**
 * The «Agregar» tab (screen 06): «Subir cartola» (the statement upload flow, unchanged) and «Registrar a
 * mano». The flows are state-driven inside the tab, like the rest of the app (no navigation library); back
 * returns to the two choices, except while a statement is in progress ([canLeaveCartola] `false`).
 */
@Composable
fun AgregarRoute(
    modo: AgregarModo,
    onModo: (AgregarModo) -> Unit,
    manual: @Composable (onBack: () -> Unit) -> Unit,
    cartola: @Composable () -> Unit,
    canLeaveCartola: Boolean,
    modifier: Modifier = Modifier,
) {
    when (modo) {
        AgregarModo.Opciones -> Opciones(onModo, modifier)
        AgregarModo.Cartola -> {
            BackHandler(enabled = canLeaveCartola) { onModo(AgregarModo.Opciones) }
            cartola()
        }
        AgregarModo.Manual -> manual { onModo(AgregarModo.Opciones) }
    }
}

@Composable
private fun Opciones(onModo: (AgregarModo) -> Unit, modifier: Modifier) {
    Scaffold(
        modifier = modifier,
        containerColor = MirachTheme.colors.base.background,
        topBar = { ScreenBar(title = RegistroManualMessages.ADD_TITLE) },
    ) { padding ->
        Column(
            Modifier.padding(padding).fillMaxSize().padding(horizontal = MirachSpacing.l, vertical = MirachSpacing.m),
            verticalArrangement = Arrangement.spacedBy(MirachSpacing.m),
        ) {
            MirachPrimaryButton(RegistroManualMessages.UPLOAD_STATEMENT, onClick = { onModo(AgregarModo.Cartola) })
            MirachSecondaryButton(RegistroManualMessages.ENTER_BY_HAND, onClick = { onModo(AgregarModo.Manual) })
        }
    }
}
