package app.mirachbudget.android.features.perfil

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import app.mirachbudget.android.core.design.FieldError
import app.mirachbudget.android.core.design.MirachPrimaryButton
import app.mirachbudget.android.core.design.MirachSpacing
import app.mirachbudget.android.core.design.MirachTextField
import app.mirachbudget.android.core.design.MirachTextStyles
import app.mirachbudget.android.core.design.MirachTheme
import app.mirachbudget.android.core.design.ScreenBar
import app.mirachbudget.android.core.networking.MirachApi
import app.mirachbudget.android.features.categorias.CenteredMessage
import app.mirachbudget.android.features.categorias.Loading
import app.mirachbudget.android.features.onboarding.PesoInput
import java.util.UUID
import kotlinx.coroutines.launch

/**
 * "Ingreso mensual", pushed from the Perfil tab. [onSaved] runs after a successful save, and the
 * screen closes through [onBack]. Each opening gets its own view model, kept across rotation.
 */
@Composable
fun IngresoMensualRoute(api: MirachApi, onBack: () -> Unit, onSaved: () -> Unit, modifier: Modifier = Modifier) {
    val currentOnSaved by rememberUpdatedState(onSaved)
    val currentOnBack by rememberUpdatedState(onBack)
    val opening = rememberSaveable { UUID.randomUUID().toString() }
    val viewModel = viewModel<IngresoMensualViewModel>(
        key = "ingreso-mensual-$opening",
        factory = viewModelFactory {
            initializer { IngresoMensualViewModel(api, onSaved = { currentOnSaved(); currentOnBack() }) }
        },
    )
    IngresoMensualScreen(viewModel, onBack, modifier)
}

@Composable
private fun IngresoMensualScreen(viewModel: IngresoMensualViewModel, onBack: () -> Unit, modifier: Modifier = Modifier) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()
    BackHandler(onBack = onBack)
    LaunchedEffect(viewModel) { viewModel.loadIfNeeded() }

    Scaffold(
        modifier = modifier,
        containerColor = MirachTheme.colors.base.background,
        topBar = { ScreenBar(title = IngresoMensualMessages.TITLE, onBack = onBack) },
    ) { padding ->
        Column(Modifier.padding(padding).fillMaxSize()) {
            Column(
                Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = MirachSpacing.l, vertical = MirachSpacing.m),
                verticalArrangement = Arrangement.spacedBy(MirachSpacing.m),
            ) {
                when (val load = state.load) {
                    PresupuestoLoad.Loading -> Loading(IngresoMensualMessages.LOADING)
                    is PresupuestoLoad.Failed -> CenteredMessage(
                        IngresoMensualMessages.load(load.failure),
                        "Reintentar",
                        onAction = { scope.launch { viewModel.load() } },
                    )
                    PresupuestoLoad.Loaded -> {
                        Text(IngresoMensualMessages.NOTE, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.mutedForeground)
                        MirachTextField(
                            value = state.digits,
                            onValueChange = viewModel::onDigits,
                            label = IngresoMensualMessages.LABEL,
                            enabled = state.save != PresupuestoSave.Saving,
                            isError = state.save is PresupuestoSave.Failed,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            visualTransformation = PesoInput.thousands,
                        )
                    }
                }
            }
            if (state.load == PresupuestoLoad.Loaded) {
                Column(
                    Modifier.fillMaxWidth().padding(horizontal = MirachSpacing.l, vertical = MirachSpacing.m),
                    verticalArrangement = Arrangement.spacedBy(MirachSpacing.s),
                ) {
                    (state.save as? PresupuestoSave.Failed)?.let { FieldError(IngresoMensualMessages.save(it.failure)) }
                    MirachPrimaryButton(
                        IngresoMensualMessages.SAVE,
                        onClick = { scope.launch { viewModel.save() } },
                        enabled = state.canSave,
                        busy = state.save == PresupuestoSave.Saving,
                    )
                }
            }
        }
    }
}
