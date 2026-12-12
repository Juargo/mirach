package app.mirachbudget.android.features.registromanual

import androidx.activity.compose.BackHandler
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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SelectableDates
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import app.mirachbudget.android.core.design.DialogTextButton
import app.mirachbudget.android.core.design.FieldError
import app.mirachbudget.android.core.design.MirachPrimaryButton
import app.mirachbudget.android.core.design.MirachSecondaryButton
import app.mirachbudget.android.core.design.MirachSpacing
import app.mirachbudget.android.core.design.MirachTextField
import app.mirachbudget.android.core.design.MirachTextStyles
import app.mirachbudget.android.core.design.MirachTheme
import app.mirachbudget.android.core.design.ScreenBar
import app.mirachbudget.android.core.networking.CategoriaCatalogo
import app.mirachbudget.android.features.categorias.CenteredMessage
import app.mirachbudget.android.features.categorias.Loading
import app.mirachbudget.android.features.categoriasheet.CategoryFormState
import app.mirachbudget.android.features.categoriasheet.CategorySheet
import app.mirachbudget.android.features.onboarding.PesoInput
import app.mirachbudget.android.features.registromanual.RegistroManualViewModel.Campo
import app.mirachbudget.android.features.registromanual.RegistroManualViewModel.CatalogState
import app.mirachbudget.android.features.registromanual.RegistroManualViewModel.Paso
import app.mirachbudget.android.features.registromanual.RegistroManualViewModel.Tipo
import app.mirachbudget.android.features.resumen.label
import app.mirachbudget.android.features.subircartola.StatusMessage
import java.time.LocalDate
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

/**
 * «Registrar a mano» (screens 07, 41, 42 and 43): the form, then the summary before saving. [onBack] leaves
 * the flow from the form; from the summary, back returns to the form with everything typed.
 */
@Composable
fun RegistroManualScreen(viewModel: RegistroManualViewModel, onBack: () -> Unit, modifier: Modifier = Modifier) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    // A save outlives the screen: leaving mid-request must not cancel it.
    val scope = viewModel.viewModelScope
    val inSummary = state.paso == Paso.Resumen
    BackHandler { if (inSummary) viewModel.backToForm() else onBack() }
    LaunchedEffect(viewModel, state.tipo, state.catalog) { viewModel.loadCatalogIfNeeded() }

    Scaffold(
        modifier = modifier,
        containerColor = MirachTheme.colors.base.background,
        topBar = {
            ScreenBar(
                title = if (inSummary) RegistroManualMessages.SUMMARY_TITLE else RegistroManualMessages.FORM_TITLE,
                onBack = { if (inSummary) viewModel.backToForm() else onBack() },
            )
        },
    ) { padding ->
        Column(
            Modifier.padding(padding).fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = MirachSpacing.l, vertical = MirachSpacing.m),
            verticalArrangement = Arrangement.spacedBy(MirachSpacing.m),
        ) {
            if (inSummary) Summary(viewModel, state, scope) else Form(viewModel, state, scope)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun Form(viewModel: RegistroManualViewModel, state: RegistroManualViewModel.State, scope: CoroutineScope) {
    var pickingDate by rememberSaveable { mutableStateOf(false) }
    var pickingCategory by rememberSaveable { mutableStateOf(false) }
    val errores = state.errores
    val catalog = (state.catalog as? CatalogState.Loaded)?.catalog
    val categoria = state.categoriaId?.let { catalog?.categoria(it) }

    TypeChoice(state.tipo, onSelect = viewModel::setTipo)

    Column(verticalArrangement = Arrangement.spacedBy(MirachSpacing.xs)) {
        MirachTextField(
            value = state.monto,
            onValueChange = viewModel::setMonto,
            label = RegistroManualMessages.AMOUNT,
            isError = Campo.Monto in errores,
            visualTransformation = PesoInput.thousands,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        )
        FieldError(errores[Campo.Monto])
    }

    Column(verticalArrangement = Arrangement.spacedBy(MirachSpacing.xs)) {
        PickerRow(RegistroManualMessages.DATE, RegistroManualMessages.date(state.fecha), isError = Campo.Fecha in errores, onClick = { pickingDate = true })
        FieldError(errores[Campo.Fecha])
    }

    Column(verticalArrangement = Arrangement.spacedBy(MirachSpacing.xs)) {
        MirachTextField(
            value = state.descripcion,
            onValueChange = viewModel::setDescripcion,
            label = RegistroManualMessages.DESCRIPTION,
            isError = Campo.Descripcion in errores,
        )
        FieldError(errores[Campo.Descripcion])
    }

    if (state.tipo == Tipo.Gasto) {
        Column(verticalArrangement = Arrangement.spacedBy(MirachSpacing.xs)) {
            when (state.catalog) {
                CatalogState.Idle, CatalogState.Loading -> Loading(RegistroManualMessages.LOADING_CATEGORIES)
                CatalogState.Failed -> CenteredMessage(RegistroManualMessages.CATEGORIES_FAILED, RegistroManualMessages.RETRY, onAction = { scope.launch { viewModel.retryCatalog() } })
                is CatalogState.Loaded -> {
                    PickerRow(
                        label = RegistroManualMessages.CATEGORY,
                        value = categoria?.let(::categoryText) ?: RegistroManualMessages.CHOOSE_CATEGORY,
                        isError = Campo.Categoria in errores,
                        onClick = { pickingCategory = true },
                    )
                    FieldError(errores[Campo.Categoria])
                }
            }
        }
    }

    state.aviso?.let { StatusMessage(it, isError = true) }
    MirachPrimaryButton(RegistroManualMessages.CONTINUE, onClick = viewModel::review)

    if (pickingDate) {
        val today = LocalDate.now()
        DatePickerSheet(
            initial = state.fecha,
            today = today,
            onPick = { viewModel.setFecha(it); pickingDate = false },
            onDismiss = { pickingDate = false },
        )
    }

    val loaded = state.catalog as? CatalogState.Loaded
    if (pickingCategory && loaded != null) {
        // A category created from the sheet is picked, so the sheet has done its job.
        LaunchedEffect(state.createdCategoryCount) { if (state.createdCategoryCount > 0) pickingCategory = false }
        CategorySheet(
            openingKey = "registro-manual",
            summaryTitle = state.descripcion.trim().ifEmpty { RegistroManualMessages.FORM_TITLE },
            summaryDetail = RegistroManualMessages.date(state.fecha),
            catalog = loaded.catalog,
            selectedId = state.categoriaId,
            form = CategoryFormState(initialPattern = null, errors = state.categoryFormErrors, isCreating = state.isCreatingCategory),
            createdCount = state.createdCategoryCount,
            onSelect = { id -> viewModel.selectCategoria(id); pickingCategory = false },
            onFormShown = viewModel::resetCategoryForm,
            onCreate = { nueva -> scope.launch { viewModel.createCategory(nueva) } },
            onDismiss = { pickingCategory = false },
            isBusy = state.isCreatingCategory,
        )
    }
}

/** «Restaurantes · Gustos»: the category with its bucket, so the choice says where the money goes. */
private fun categoryText(categoria: CategoriaCatalogo): String = "${categoria.nombre} · ${categoria.bucket.label}"

@Composable
private fun Summary(viewModel: RegistroManualViewModel, state: RegistroManualViewModel.State, scope: CoroutineScope) {
    val colors = MirachTheme.colors
    val categoria = state.categoriaId?.let { (state.catalog as? CatalogState.Loaded)?.catalog?.categoria(it) }
    Column(
        Modifier.fillMaxWidth().background(colors.base.card).padding(MirachSpacing.m),
        verticalArrangement = Arrangement.spacedBy(MirachSpacing.s),
    ) {
        SummaryLine(RegistroManualMessages.TYPE_LABEL, RegistroManualMessages.summaryType(state.tipo))
        SummaryLine(RegistroManualMessages.AMOUNT, RegistroManualMessages.summaryAmount(PesoInput.amount(state.monto) ?: 0))
        SummaryLine(RegistroManualMessages.DATE, RegistroManualMessages.date(state.fecha))
        SummaryLine(RegistroManualMessages.DESCRIPTION, state.descripcion.trim())
        if (state.tipo == Tipo.Gasto && categoria != null) SummaryLine(RegistroManualMessages.CATEGORY, categoryText(categoria))
    }
    state.aviso?.let { StatusMessage(it, isError = true) }
    // Disabled with a spinner while the request runs: a second tap cannot create a second movement.
    MirachPrimaryButton(
        RegistroManualMessages.SAVE,
        onClick = { scope.launch { viewModel.confirm() } },
        enabled = !state.isSaving,
        busy = state.isSaving,
    )
    MirachSecondaryButton(RegistroManualMessages.EDIT, onClick = viewModel::backToForm, enabled = !state.isSaving)
}

/** One label and its value, read together by TalkBack. */
@Composable
private fun SummaryLine(label: String, value: String) {
    Column(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}) {
        Text(label, style = MirachTextStyles.etiqueta, color = MirachTheme.colors.base.mutedForeground)
        Text(value, style = MirachTextStyles.cuerpoDestacado, color = MirachTheme.colors.base.foreground)
    }
}

/** Figma's «Selector segmentado» for the two types; the chosen one is filled, so it never rests on color alone. */
@Composable
private fun TypeChoice(selection: Tipo, onSelect: (Tipo) -> Unit) {
    val colors = MirachTheme.colors.base
    Row(Modifier.fillMaxWidth().border(1.dp, colors.input).selectableGroup()) {
        Tipo.entries.forEach { option ->
            val selected = selection == option
            Box(
                Modifier
                    .weight(1f)
                    .heightIn(min = 48.dp)
                    .background(if (selected) colors.primary else Color.Transparent)
                    .selectable(selected = selected, onClick = { onSelect(option) }, role = Role.RadioButton)
                    .padding(horizontal = MirachSpacing.xs),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    RegistroManualMessages.typeLabel(option),
                    style = MirachTextStyles.cuerpoDestacado,
                    textAlign = TextAlign.Center,
                    color = if (selected) colors.primaryForeground else colors.foreground,
                )
            }
        }
    }
}

/** A field that opens a picker: its label above and the value in the field's frame, red when [isError]. */
@Composable
private fun PickerRow(label: String, value: String, isError: Boolean, onClick: () -> Unit) {
    val colors = MirachTheme.colors.base
    Column(
        Modifier
            .fillMaxWidth()
            .heightIn(min = 56.dp)
            .border(1.dp, if (isError) colors.destructive else colors.border)
            .selectable(selected = false, onClick = onClick, role = Role.Button)
            .padding(horizontal = MirachSpacing.m, vertical = MirachSpacing.s),
        verticalArrangement = Arrangement.Center,
    ) {
        Text(label, style = MirachTextStyles.etiqueta, color = colors.mutedForeground)
        Text(value, style = MirachTextStyles.cuerpo, color = colors.foreground)
    }
}

/** Material's date picker with no day after [today] to pick. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DatePickerSheet(initial: LocalDate, today: LocalDate, onPick: (LocalDate) -> Unit, onDismiss: () -> Unit) {
    val pickerState = rememberDatePickerState(
        initialSelectedDateMillis = FechaPicker.toMillis(initial),
        selectableDates = object : SelectableDates {
            override fun isSelectableDate(utcTimeMillis: Long): Boolean = FechaPicker.isSelectable(utcTimeMillis, today)

            override fun isSelectableYear(year: Int): Boolean = FechaPicker.isSelectableYear(year, today)
        },
    )
    DatePickerDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            DialogTextButton(
                RegistroManualMessages.DATE_CONFIRM,
                onClick = { pickerState.selectedDateMillis?.let { onPick(FechaPicker.fromMillis(it)) } ?: onDismiss() },
            )
        },
        dismissButton = { DialogTextButton(RegistroManualMessages.DATE_CANCEL, onClick = onDismiss) },
    ) { DatePicker(state = pickerState) }
}
