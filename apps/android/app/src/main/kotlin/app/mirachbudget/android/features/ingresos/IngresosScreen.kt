package app.mirachbudget.android.features.ingresos

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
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
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import app.mirachbudget.android.core.design.DialogDestructiveButton
import app.mirachbudget.android.core.design.DialogTextButton
import app.mirachbudget.android.core.design.MirachAlertDialog
import app.mirachbudget.android.core.design.MirachSpacing
import app.mirachbudget.android.core.design.MirachTextStyles
import app.mirachbudget.android.core.design.MirachTheme
import app.mirachbudget.android.core.design.ScreenBar
import app.mirachbudget.android.core.design.mirachFigures
import app.mirachbudget.android.core.formatting.Format
import app.mirachbudget.android.core.networking.Ingreso
import app.mirachbudget.android.core.networking.IngresosMes
import app.mirachbudget.android.features.categorias.CenteredMessage
import app.mirachbudget.android.features.categorias.Loading
import app.mirachbudget.android.features.categorias.Notice
import app.mirachbudget.android.features.detallebucket.DetalleBucketMessages
import app.mirachbudget.android.features.ingresos.IngresosViewModel.Content
import app.mirachbudget.android.features.resumen.MonthSelector
import app.mirachbudget.android.features.resumen.isLargeText
import kotlinx.coroutines.launch

/**
 * "Ingresos del mes": the month's incomes with their total and origin (port of iOS `IngresosView`).
 * A tap on a row offers «Ignorar movimiento» (or «Volver a contarlo») and, for an income typed by
 * hand, «Eliminar movimiento». [onBack] returns to the Resumen.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun IngresosScreen(viewModel: IngresosViewModel, onBack: () -> Unit, modifier: Modifier = Modifier) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    // A change outlives the screen: going back mid-request must not cancel it (or its `onChanged`).
    val scope = viewModel.viewModelScope
    BackHandler(onBack = onBack)
    // Runs again on every appearance; once loaded it does nothing, so the month is kept.
    LaunchedEffect(viewModel) { viewModel.loadIfNeeded() }

    Scaffold(
        modifier = modifier,
        containerColor = MirachTheme.colors.base.background,
        topBar = { ScreenBar(title = IngresosMessages.TITLE, onBack = onBack) },
        bottomBar = { state.notice?.let { NoticeStrip(it, enabled = !state.isUpdating, onUndo = { scope.launch { viewModel.undo() } }) } },
    ) { padding ->
        PullToRefreshBox(
            isRefreshing = state.isRefreshing,
            onRefresh = { scope.launch { viewModel.refresh() } },
            modifier = Modifier.padding(padding).fillMaxSize(),
        ) {
            LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(horizontal = MirachSpacing.l, vertical = MirachSpacing.m)) {
                when (val content = state.content) {
                    Content.Loading -> item { Loading(IngresosMessages.LOADING) }
                    is Content.Failed -> item {
                        val text = if (content.failure == IngresosViewModel.Failure.Connection) IngresosMessages.LOAD_FAILED_CONNECTION else IngresosMessages.LOAD_FAILED
                        CenteredMessage(text, IngresosMessages.RETRY, onAction = { scope.launch { viewModel.retry() } })
                    }
                    is Content.Loaded -> {
                        val mes = content.mes
                        item(key = "months") {
                            MonthSelector(mes.periodo, state.anterior, state.siguiente, onSelect = { scope.launch { viewModel.select(it) } }, modifier = Modifier.padding(bottom = MirachSpacing.m))
                        }
                        state.refreshNotice?.let { text -> item(key = "refresh-notice") { Notice(text, isError = true, Modifier.padding(bottom = MirachSpacing.m)) } }
                        if (mes.transacciones.isEmpty()) {
                            item(key = "empty") { Empty(mes) }
                        } else {
                            item(key = "header") { Header(mes) }
                            items(mes.transacciones, key = { "row-${it.id}" }) { ingreso ->
                                IncomeRow(ingreso, enabled = !state.isUpdating, onTap = { viewModel.choose(ingreso) })
                            }
                        }
                    }
                }
            }
        }
    }

    state.chosen?.let { ingreso -> ActionsDialog(ingreso, viewModel) }
    state.pendingDeletion?.let { ingreso ->
        MirachAlertDialog(
            onDismissRequest = viewModel::cancelDeletion,
            title = IngresosMessages.DELETE_TITLE,
            confirmButton = { DialogDestructiveButton(IngresosMessages.DELETE_CONFIRM, onClick = { scope.launch { viewModel.confirmDeletion() } }) },
            dismissButton = { DialogTextButton(IngresosMessages.CANCEL, onClick = viewModel::cancelDeletion) },
        ) { Text("${ingreso.descripcion}. ${IngresosMessages.DELETE_MESSAGE}") }
    }
}

/** What a tap on a row offers: ignore (or count again), delete when typed by hand, cancel. */
@Composable
private fun ActionsDialog(ingreso: Ingreso, viewModel: IngresosViewModel) {
    val scope = viewModel.viewModelScope
    MirachAlertDialog(
        onDismissRequest = viewModel::dismissChoice,
        title = ingreso.descripcion,
        confirmButton = {},
        dismissButton = {},
    ) {
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.End) {
            DialogTextButton(IngresosMessages.ignoreAction(ingreso), onClick = { scope.launch { viewModel.toggleIgnored(ingreso) } })
            // Only an income typed by hand can be deleted (MOV-10); the confirmation comes next.
            if (ingreso.isManual) {
                DialogTextButton(IngresosMessages.DELETE, onClick = { viewModel.askToDelete(ingreso) }, contentColor = MirachTheme.colors.feedback.errorText)
            }
            DialogTextButton(IngresosMessages.CANCEL, onClick = viewModel::dismissChoice)
        }
    }
}

/** «Movimiento ignorado» with «Deshacer», or what went wrong. The mark and the words carry the meaning, not the color. */
@Composable
private fun NoticeStrip(notice: IngresosViewModel.Notice, enabled: Boolean, onUndo: () -> Unit) {
    val colors = MirachTheme.colors.base
    Column(Modifier.fillMaxWidth()) {
        HorizontalDivider(color = colors.border)
        val text: @Composable (Modifier) -> Unit = { Notice(notice.text, isError = notice.isFailure, it.padding(horizontal = MirachSpacing.m)) }
        val undo: @Composable () -> Unit = {
            if (notice.undo != null) {
                TextButton(onClick = onUndo, enabled = enabled, modifier = Modifier.heightIn(min = 48.dp)) {
                    Text(IngresosMessages.UNDO, style = MirachTextStyles.boton)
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

@Composable
private fun Empty(mes: IngresosMes) {
    Column(
        Modifier.fillMaxWidth().padding(top = MirachSpacing.xl),
        verticalArrangement = Arrangement.spacedBy(MirachSpacing.s),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(IngresosMessages.empty(mes.periodo), style = MirachTextStyles.cuerpoDestacado, color = MirachTheme.colors.base.foreground, textAlign = TextAlign.Center)
        Text(IngresosMessages.EMPTY_BODY, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.mutedForeground, textAlign = TextAlign.Center)
    }
}

/** The month's total in «Número grande» (the API's) with the count under it. */
@Composable
private fun Header(mes: IngresosMes) {
    val colors = MirachTheme.colors
    Column(
        Modifier.fillMaxWidth().padding(bottom = MirachSpacing.s).clearAndSetSemantics { contentDescription = IngresosMessages.headerLabel(mes) },
        verticalArrangement = Arrangement.spacedBy(MirachSpacing.s),
    ) {
        Text(IngresosMessages.INCOME, style = MirachTextStyles.etiqueta, color = colors.base.mutedForeground)
        Text(Format.income(mes.total), style = MirachTextStyles.numeroGrande.mirachFigures(), maxLines = 1, color = colors.ingreso.text)
        Text(IngresosMessages.count(mes.conteo), style = MirachTextStyles.cuerpo, color = colors.base.mutedForeground)
    }
}

/** One income: a single TalkBack element that opens its actions. */
@Composable
private fun IncomeRow(ingreso: Ingreso, enabled: Boolean, onTap: () -> Unit) {
    val colors = MirachTheme.colors
    val label = IngresosMessages.rowLabel(ingreso)
    val hint = IngresosMessages.ignoreAction(ingreso)
    Column {
        Column(
            Modifier
                .fillMaxWidth()
                .heightIn(min = 48.dp)
                .clickable(enabled = enabled, onClick = onTap)
                .padding(vertical = 10.dp)
                .clearAndSetSemantics {
                    contentDescription = label
                    role = Role.Button
                    if (enabled) onClick(label = hint) { onTap(); true } else disabled()
                },
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            val amount: @Composable () -> Unit = {
                Text(
                    Format.income(ingreso.monto),
                    style = MirachTextStyles.cuerpoDestacado.mirachFigures(),
                    maxLines = 1,
                    // Ignored or overdraft: it counts in no total, so the amount is muted (its mark says why).
                    color = if (ingreso.outsideTotals) colors.base.mutedForeground else colors.ingreso.text,
                )
            }
            if (isLargeText()) {
                Text(ingreso.descripcion, style = MirachTextStyles.cuerpo, color = colors.base.foreground)
                amount()
            } else {
                Row(horizontalArrangement = Arrangement.spacedBy(MirachSpacing.m)) {
                    Text(ingreso.descripcion, style = MirachTextStyles.cuerpo, maxLines = 2, color = colors.base.foreground, modifier = Modifier.weight(1f))
                    amount()
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(MirachSpacing.s)) {
                Text(IngresosMessages.rowSubtitle(ingreso), style = MirachTextStyles.etiqueta, color = colors.base.mutedForeground)
                // Color never goes alone: the muted amount comes with these words.
                if (ingreso.ignorado) Text(DetalleBucketMessages.IGNORED_MARK, style = MirachTextStyles.etiqueta, color = colors.base.mutedForeground)
                if (ingreso.sobregiro) Text(IngresosMessages.OVERDRAFT_MARK, style = MirachTextStyles.etiqueta, color = colors.base.mutedForeground)
                if (ingreso.traspaso) Text(DetalleBucketMessages.TRANSFER_MARK, style = MirachTextStyles.etiqueta, color = colors.base.mutedForeground)
            }
        }
        HorizontalDivider(color = colors.base.border)
    }
}
