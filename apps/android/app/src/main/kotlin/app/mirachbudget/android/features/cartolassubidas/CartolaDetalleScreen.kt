package app.mirachbudget.android.features.cartolassubidas

import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import app.mirachbudget.android.core.design.MirachPrimaryButton
import app.mirachbudget.android.core.design.MirachSpacing
import app.mirachbudget.android.core.design.MirachTextStyles
import app.mirachbudget.android.core.design.MirachTheme
import app.mirachbudget.android.core.design.ScreenBar
import app.mirachbudget.android.core.design.mirachFigures
import app.mirachbudget.android.core.networking.CartolaDetalle
import app.mirachbudget.android.core.networking.CartolaSubida
import app.mirachbudget.android.features.cartolassubidas.CartolaDetalleViewModel.Closed
import app.mirachbudget.android.features.cartolassubidas.CartolaDetalleViewModel.Content
import app.mirachbudget.android.features.categorias.CenteredMessage
import app.mirachbudget.android.features.categorias.Loading
import app.mirachbudget.android.features.categorias.Notice
import app.mirachbudget.android.features.movimientos.MovementLine
import app.mirachbudget.android.features.resumen.card
import kotlinx.coroutines.launch

/**
 * The detail of one import: what it brought in, before deleting it. A failed import shows its state
 * and reason and no movements. [onClose] returns to the list, after deleting or when the import no
 * longer exists.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CartolaDetalleScreen(viewModel: CartolaDetalleViewModel, onClose: () -> Unit, modifier: Modifier = Modifier) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    // A deletion outlives the screen: going back mid-request must not cancel it (or the list's refresh).
    val scope = viewModel.viewModelScope
    val context = LocalContext.current
    BackHandler(onBack = onClose)
    LaunchedEffect(viewModel) { viewModel.loadIfNeeded() }
    LaunchedEffect(state.closed) {
        val closed = state.closed ?: return@LaunchedEffect
        if (closed == Closed.Gone) Toast.makeText(context, CartolasSubidasMessages.GONE, Toast.LENGTH_SHORT).show()
        onClose()
    }

    Scaffold(
        modifier = modifier,
        containerColor = MirachTheme.colors.base.background,
        topBar = { ScreenBar(CartolasSubidasMessages.DETAIL_TITLE, onBack = onClose) },
    ) { padding ->
        LazyColumn(
            Modifier.padding(padding).fillMaxSize(),
            contentPadding = PaddingValues(horizontal = MirachSpacing.l, vertical = MirachSpacing.m),
            verticalArrangement = Arrangement.spacedBy(MirachSpacing.m),
        ) {
            when (val content = state.content) {
                Content.Loading -> item { Loading(CartolasSubidasMessages.DETAIL_LOADING) }
                is Content.Failed -> item {
                    CenteredMessage(
                        CartolasSubidasMessages.loadFailure(content.failure),
                        CartolasSubidasMessages.RETRY,
                        onAction = { scope.launch { viewModel.retry() } },
                    )
                }
                is Content.Loaded -> {
                    val detalle = content.detalle
                    state.deleteFailure?.let { failure -> item { Notice(failure.text, isError = true) } }
                    item { Header(detalle) }
                    if (detalle.cartola.estado == CartolaSubida.Estado.Procesada) {
                        item { Totals(detalle) }
                        items(detalle.movimientos, key = { it.id }) { movement ->
                            MovementLine(
                                label = CartolasSubidasMessages.movementLabel(movement),
                                descripcion = movement.descripcion,
                                fecha = movement.fecha,
                                amount = CartolasSubidasMessages.amount(movement),
                                mutedAmount = movement.outsideTotals,
                                marks = CartolasSubidasMessages.marks(movement),
                                category = CartolasSubidasMessages.category(movement),
                            )
                        }
                    } else {
                        item { Notice(CartolasSubidasMessages.FAILED_NOTICE, isError = true) }
                    }
                    item {
                        MirachPrimaryButton(
                            CartolasSubidasMessages.DELETE_CARTOLA,
                            onClick = viewModel::requestDeletion,
                            enabled = !state.isDeleting,
                            busy = state.isDeleting,
                            containerColor = MirachTheme.colors.base.destructive,
                        )
                    }
                }
            }
        }
    }

    val loaded = (state.content as? Content.Loaded)?.detalle?.cartola
    if (state.confirmingDeletion && loaded != null) {
        DeleteDialog(
            cartola = loaded,
            onDelete = { scope.launch { viewModel.confirmDeletion() } },
            onCancel = viewModel::cancelDeletion,
        )
    }
}

@Composable
private fun Header(detalle: CartolaDetalle) {
    Column(Modifier.card()) { CartolaSummary(detalle.cartola) }
}

/** Period, count and the two totals of a processed import; exact money, never rounded. */
@Composable
private fun Totals(detalle: CartolaDetalle) {
    Column(Modifier.card(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        CartolasSubidasMessages.period(detalle)?.let { Line(CartolasSubidasMessages.PERIOD, it) }
        Line(CartolasSubidasMessages.MOVEMENTS, CartolasSubidasMessages.movimientos(detalle.cartola) ?: "")
        Line(CartolasSubidasMessages.CARGOS, CartolasSubidasMessages.totalCargos(detalle))
        Line(CartolasSubidasMessages.ABONOS, CartolasSubidasMessages.totalAbonos(detalle))
    }
}

@Composable
private fun Line(label: String, value: String) {
    Row(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}, horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.mutedForeground)
        Text(value, style = MirachTextStyles.cuerpoDestacado.mirachFigures(), color = MirachTheme.colors.base.foreground)
    }
}
