package app.mirachbudget.android.features.traspasos

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import app.mirachbudget.android.core.design.MirachPrimaryButton
import app.mirachbudget.android.core.design.MirachSecondaryButton
import app.mirachbudget.android.core.design.MirachSpacing
import app.mirachbudget.android.core.design.MirachTextStyles
import app.mirachbudget.android.core.design.MirachTheme
import app.mirachbudget.android.core.design.ScreenBar
import app.mirachbudget.android.core.design.mirachFigures
import app.mirachbudget.android.core.formatting.Format
import app.mirachbudget.android.core.networking.TraspasoSugerido
import app.mirachbudget.android.features.categorias.CenteredMessage
import app.mirachbudget.android.features.categorias.Loading
import app.mirachbudget.android.features.categorias.Notice
import app.mirachbudget.android.features.resumen.card
import app.mirachbudget.android.features.resumen.isLargeText
import app.mirachbudget.android.features.traspasos.TraspasosViewModel.Content
import kotlinx.coroutines.launch

/**
 * Screen 25 «Confirmar traspaso propio»: each suggested pair with its amount, both accounts, descriptions and
 * dates, and «Confirmar» or «No es traspaso». The notice of the last write, with «Deshacer» after a
 * confirmation, stays at the bottom. [onBack] returns to the screen it was opened from. The writes
 * outlive the screen: going back mid-request must not cancel it.
 */
@Composable
fun TraspasosScreen(viewModel: TraspasosViewModel, onBack: () -> Unit, modifier: Modifier = Modifier) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val scope = viewModel.viewModelScope
    BackHandler(onBack = onBack)
    LaunchedEffect(viewModel) { viewModel.loadIfNeeded() }

    Scaffold(
        modifier = modifier,
        containerColor = MirachTheme.colors.base.background,
        topBar = { ScreenBar(TraspasosMessages.TITLE, onBack = onBack) },
        bottomBar = { state.notice?.let { NoticeStrip(it, enabled = "undo" !in state.busy, onUndo = { scope.launch { viewModel.undo() } }) } },
    ) { padding ->
        LazyColumn(
            Modifier.padding(padding).fillMaxSize(),
            contentPadding = PaddingValues(horizontal = MirachSpacing.l, vertical = MirachSpacing.m),
            verticalArrangement = Arrangement.spacedBy(MirachSpacing.m),
        ) {
            when (val content = state.content) {
                Content.Loading -> item { Loading(TraspasosMessages.LOADING) }
                is Content.Failed -> item {
                    CenteredMessage(TraspasosMessages.loadFailure(content.failure), TraspasosMessages.RETRY, onAction = { scope.launch { viewModel.retry() } })
                }
                is Content.Loaded -> {
                    item { Text(TraspasosMessages.INTRO, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.mutedForeground) }
                    if (content.sugerencias.isEmpty()) {
                        item {
                            Text(
                                TraspasosMessages.EMPTY,
                                style = MirachTextStyles.cuerpoDestacado,
                                color = MirachTheme.colors.base.foreground,
                                textAlign = TextAlign.Center,
                                modifier = Modifier.fillMaxWidth().padding(top = MirachSpacing.xl),
                            )
                        }
                    } else {
                        items(content.sugerencias, key = { it.key }) { pair ->
                            PairCard(
                                pair = pair,
                                enabled = pair.key !in state.busy,
                                onConfirm = { scope.launch { viewModel.confirm(pair) } },
                                onDiscard = { scope.launch { viewModel.discard(pair) } },
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun PairCard(pair: TraspasoSugerido, enabled: Boolean, onConfirm: () -> Unit, onDiscard: () -> Unit) {
    val colors = MirachTheme.colors.base
    Column(Modifier.card(), verticalArrangement = Arrangement.spacedBy(MirachSpacing.s)) {
        Column(
            Modifier.fillMaxWidth().clearAndSetSemantics { contentDescription = TraspasosMessages.cardLabel(pair) },
            verticalArrangement = Arrangement.spacedBy(MirachSpacing.xs),
        ) {
            Text(Format.money(pair.cargo.monto), style = MirachTextStyles.numeroGrande.mirachFigures(), color = colors.foreground)
            Text(TraspasosMessages.leavesFrom(pair), style = MirachTextStyles.cuerpoDestacado, color = colors.foreground)
            Text(TraspasosMessages.detail(pair.cargo), style = MirachTextStyles.etiqueta, color = colors.mutedForeground)
            Text(TraspasosMessages.arrivesAt(pair), style = MirachTextStyles.cuerpoDestacado, color = colors.foreground)
            Text(TraspasosMessages.detail(pair.abono), style = MirachTextStyles.etiqueta, color = colors.mutedForeground)
        }
        if (isLargeText()) {
            Column(verticalArrangement = Arrangement.spacedBy(MirachSpacing.s)) {
                MirachPrimaryButton(TraspasosMessages.CONFIRM, onClick = onConfirm, enabled = enabled, modifier = Modifier.fillMaxWidth())
                MirachSecondaryButton(TraspasosMessages.NOT_TRANSFER, onClick = onDiscard, enabled = enabled, modifier = Modifier.fillMaxWidth())
            }
        } else {
            Row(horizontalArrangement = Arrangement.spacedBy(MirachSpacing.s)) {
                MirachPrimaryButton(TraspasosMessages.CONFIRM, onClick = onConfirm, enabled = enabled, modifier = Modifier.weight(1f))
                MirachSecondaryButton(TraspasosMessages.NOT_TRANSFER, onClick = onDiscard, enabled = enabled, modifier = Modifier.weight(1f))
            }
        }
    }
}

/** «Traspaso confirmado» with «Deshacer», or what went wrong. The mark and the words carry the meaning, not the color. */
@Composable
private fun NoticeStrip(notice: TraspasosViewModel.Notice, enabled: Boolean, onUndo: () -> Unit) {
    Column(Modifier.fillMaxWidth()) {
        HorizontalDivider(color = MirachTheme.colors.base.border)
        val text: @Composable (Modifier) -> Unit = { Notice(notice.text, isError = notice.isFailure, it.padding(horizontal = MirachSpacing.m)) }
        val undo: @Composable () -> Unit = {
            if (notice.undoTransferId != null) {
                TextButton(onClick = onUndo, enabled = enabled, modifier = Modifier.heightIn(min = 48.dp)) {
                    Text(TraspasosMessages.UNDO, style = MirachTextStyles.boton)
                }
            }
        }
        if (isLargeText()) {
            Column { text(Modifier); undo() }
        } else {
            Row(Modifier.heightIn(min = 48.dp), verticalAlignment = Alignment.CenterVertically) { text(Modifier.weight(1f)); undo() }
        }
    }
}

/** The entry to screen 25 on a host screen: a full-width secondary button, hidden by the caller when there is nothing to review. */
@Composable
fun TraspasosEntry(count: Int, onClick: () -> Unit, modifier: Modifier = Modifier) {
    if (count <= 0) return
    MirachSecondaryButton(TraspasosMessages.entry(count), onClick = onClick, modifier = modifier.fillMaxWidth())
}
