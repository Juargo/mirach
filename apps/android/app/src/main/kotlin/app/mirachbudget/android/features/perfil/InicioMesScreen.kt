package app.mirachbudget.android.features.perfil

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import app.mirachbudget.android.core.design.FieldError
import app.mirachbudget.android.core.design.MirachPrimaryButton
import app.mirachbudget.android.core.design.MirachSpacing
import app.mirachbudget.android.core.design.MirachTextStyles
import app.mirachbudget.android.core.design.MirachTheme
import app.mirachbudget.android.core.design.ScreenBar
import app.mirachbudget.android.core.networking.MirachApi
import app.mirachbudget.android.features.categorias.CenteredMessage
import app.mirachbudget.android.features.categorias.Loading
import java.util.UUID
import kotlinx.coroutines.launch

/**
 * "Inicio del mes", pushed from the Perfil tab. [onSaved] runs after a successful save, and the
 * screen closes through [onBack]. Each opening gets its own view model, kept across rotation.
 */
@Composable
fun InicioMesRoute(api: MirachApi, onBack: () -> Unit, onSaved: () -> Unit, modifier: Modifier = Modifier) {
    val currentOnSaved by rememberUpdatedState(onSaved)
    val currentOnBack by rememberUpdatedState(onBack)
    val opening = rememberSaveable { UUID.randomUUID().toString() }
    val viewModel = viewModel<InicioMesViewModel>(
        key = "inicio-mes-$opening",
        factory = viewModelFactory {
            initializer { InicioMesViewModel(api, onSaved = { currentOnSaved(); currentOnBack() }) }
        },
    )
    InicioMesScreen(viewModel, onBack, modifier)
}

@Composable
private fun InicioMesScreen(viewModel: InicioMesViewModel, onBack: () -> Unit, modifier: Modifier = Modifier) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()
    BackHandler(onBack = onBack)
    LaunchedEffect(viewModel) { viewModel.loadIfNeeded() }

    Scaffold(
        modifier = modifier,
        containerColor = MirachTheme.colors.base.background,
        topBar = { ScreenBar(title = InicioMesMessages.TITLE, onBack = onBack) },
    ) { padding ->
        Column(Modifier.padding(padding).fillMaxSize()) {
            Column(
                Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = MirachSpacing.l, vertical = MirachSpacing.m),
                verticalArrangement = Arrangement.spacedBy(MirachSpacing.m),
            ) {
                when (val load = state.load) {
                    PresupuestoLoad.Loading -> Loading(InicioMesMessages.LOADING)
                    is PresupuestoLoad.Failed -> CenteredMessage(
                        InicioMesMessages.load(load.failure),
                        "Reintentar",
                        onAction = { scope.launch { viewModel.load() } },
                    )
                    PresupuestoLoad.Loaded -> {
                        Text(InicioMesMessages.NOTE, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.mutedForeground)
                        Text(InicioMesMessages.PROMPT, style = MirachTextStyles.cuerpoDestacado, color = MirachTheme.colors.base.foreground)
                        DayGrid(selected = state.selected, onSelect = viewModel::select)
                    }
                }
            }
            if (state.load == PresupuestoLoad.Loaded) {
                Column(
                    Modifier.fillMaxWidth().padding(horizontal = MirachSpacing.l, vertical = MirachSpacing.m),
                    verticalArrangement = Arrangement.spacedBy(MirachSpacing.s),
                ) {
                    (state.save as? PresupuestoSave.Failed)?.let { FieldError(InicioMesMessages.save(it.failure)) }
                    MirachPrimaryButton(
                        InicioMesMessages.SAVE,
                        onClick = { scope.launch { viewModel.save() } },
                        enabled = state.canSave,
                        busy = state.save == PresupuestoSave.Saving,
                    )
                }
            }
        }
    }
}

/** Days 1 to 28 in rows of seven, one radio each. */
@Composable
private fun DayGrid(selected: Int?, onSelect: (Int) -> Unit) {
    Column(Modifier.selectableGroup(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        InicioMesViewModel.DAYS.chunked(DAYS_PER_ROW).forEach { week ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                week.forEach { day -> DayCell(day, selected == day, onSelect = { onSelect(day) }, Modifier.weight(1f)) }
            }
        }
    }
}

@Composable
private fun DayCell(day: Int, selected: Boolean, onSelect: () -> Unit, modifier: Modifier = Modifier) {
    val colors = MirachTheme.colors.base
    Box(
        modifier
            .heightIn(min = 48.dp)
            .background(if (selected) colors.primary else colors.card)
            .border(BorderStroke(1.dp, if (selected) colors.primary else colors.border))
            .selectable(selected = selected, role = Role.RadioButton, onClick = onSelect)
            .clearAndSetSemantics { contentDescription = InicioMesMessages.day(day) },
        contentAlignment = Alignment.Center,
    ) {
        Text(day.toString(), style = MirachTextStyles.cuerpo, color = if (selected) colors.primaryForeground else colors.foreground)
    }
}

private const val DAYS_PER_ROW = 7
