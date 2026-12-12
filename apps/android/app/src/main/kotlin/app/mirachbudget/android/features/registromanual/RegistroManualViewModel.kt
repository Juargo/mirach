package app.mirachbudget.android.features.registromanual

import androidx.lifecycle.ViewModel
import app.mirachbudget.android.core.networking.CatalogoCategorias
import app.mirachbudget.android.core.networking.MirachApi
import app.mirachbudget.android.core.networking.MovimientoManualException
import app.mirachbudget.android.core.networking.NuevaCategoria
import app.mirachbudget.android.core.networking.NuevoMovimientoManual
import app.mirachbudget.android.core.networking.SessionExpiredException
import app.mirachbudget.android.features.onboarding.PesoInput
import app.mirachbudget.android.features.subircartola.SubirCartolaMessages
import app.mirachbudget.android.features.subircartola.SubirCartolaViewModel.CategoryFormErrors
import java.io.IOException
import java.time.LocalDate
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update

/**
 * State of «Registrar a mano» (MOV-02): the form (screens 07, 41, 42), the summary shown before
 * saving (43) and the save itself. The app validates what it can (required fields, no future date) but
 * the server decides: a 400 keeps what was typed and marks the field its `code` names. [State.savedCount]
 * grows by one per saved movement: the root, which owns the other tabs, shows Resumen and reloads what changed
 * when it sees the count grow (a callback would outlive the composition that made it).
 */
class RegistroManualViewModel(
    private val api: MirachApi,
    private val today: () -> LocalDate = LocalDate::now,
) : ViewModel() {
    enum class Tipo { Gasto, Ingreso }

    /** The fields a message can sit under. */
    enum class Campo { Monto, Fecha, Descripcion, Categoria }

    enum class Paso { Formulario, Resumen }

    /** The user's categories, read the first time a Gasto is being typed. */
    sealed interface CatalogState {
        data object Idle : CatalogState
        data object Loading : CatalogState
        data class Loaded(val catalog: CatalogoCategorias) : CatalogState
        data object Failed : CatalogState
    }

    data class State(
        val tipo: Tipo = Tipo.Gasto,
        /** Only the digits: whole pesos. */
        val monto: String = "",
        val fecha: LocalDate,
        val descripcion: String = "",
        val categoriaId: String? = null,
        val paso: Paso = Paso.Formulario,
        val isSaving: Boolean = false,
        /** What is wrong with each field, from the app's own checks or from a 400. */
        val errores: Map<Campo, String> = emptyMap(),
        /** A message about the save as a whole (the Plus text, a connection failure, an unplaceable 400). */
        val aviso: String? = null,
        val catalog: CatalogState = CatalogState.Idle,
        val isCreatingCategory: Boolean = false,
        val categoryFormErrors: CategoryFormErrors = CategoryFormErrors(),
        /** Grows by one with every category created: the sheet's form closes when it changes. */
        val createdCategoryCount: Int = 0,
        /** Grows by one with every movement the server saved. */
        val savedCount: Int = 0,
    )

    private val _state = MutableStateFlow(State(fecha = today()))
    val state: StateFlow<State> = _state

    /** Bumped on every catalog read, so an answer for an older one is dropped. */
    private var catalogGeneration = 0

    // --- the form

    fun setTipo(tipo: Tipo) = _state.update { it.copy(tipo = tipo, errores = it.errores - Campo.Categoria, aviso = null) }

    fun setMonto(text: String) = _state.update { it.copy(monto = PesoInput.digits(text), errores = it.errores - Campo.Monto, aviso = null) }

    fun setFecha(fecha: LocalDate) = _state.update { it.copy(fecha = fecha, errores = it.errores - Campo.Fecha, aviso = null) }

    fun setDescripcion(text: String) = _state.update { it.copy(descripcion = text, errores = it.errores - Campo.Descripcion, aviso = null) }

    fun selectCategoria(id: String) = _state.update { it.copy(categoriaId = id, errores = it.errores - Campo.Categoria, aviso = null) }

    // --- the categories

    /** Reads the catalog the first time a Gasto needs it. */
    suspend fun loadCatalogIfNeeded() {
        val current = _state.value
        if (current.tipo == Tipo.Gasto && current.catalog == CatalogState.Idle) loadCatalog()
    }

    suspend fun retryCatalog() {
        if (_state.value.catalog == CatalogState.Failed) loadCatalog()
    }

    /** The catalog changed elsewhere (Categorías, a merge): it is read again the next time it is needed. */
    fun catalogDidChange() = _state.update { if (it.catalog is CatalogState.Loaded || it.catalog == CatalogState.Failed) it.copy(catalog = CatalogState.Idle) else it }

    private suspend fun loadCatalog() {
        catalogGeneration += 1
        val mine = catalogGeneration
        _state.update { it.copy(catalog = CatalogState.Loading) }
        val next = try {
            CatalogState.Loaded(api.categorias())
        } catch (cancelled: CancellationException) {
            if (mine == catalogGeneration) _state.update { it.copy(catalog = CatalogState.Idle) }
            throw cancelled
        } catch (_: Exception) {
            // A rejected session is already being handled; either way the form offers a retry.
            CatalogState.Failed
        }
        if (mine == catalogGeneration) {
            _state.update { state ->
                // A category deleted meanwhile cannot stay picked.
                val stillThere = next is CatalogState.Loaded && state.categoriaId?.let { next.catalog.categoria(it) } != null
                state.copy(catalog = next, categoriaId = if (stillThere || next !is CatalogState.Loaded) state.categoriaId else null)
            }
        }
    }

    fun resetCategoryForm() = _state.update { it.copy(categoryFormErrors = CategoryFormErrors()) }

    /** «Crear» in the sheet's form: the new category joins the catalog and is picked. */
    suspend fun createCategory(nueva: NuevaCategoria) {
        val current = _state.value
        val categories = (current.catalog as? CatalogState.Loaded)?.catalog ?: return
        if (current.isCreatingCategory) return
        _state.update { it.copy(isCreatingCategory = true, categoryFormErrors = CategoryFormErrors()) }
        val category = try {
            api.crearCategoria(nueva)
        } catch (cancelled: CancellationException) {
            _state.update { it.copy(isCreatingCategory = false) }
            throw cancelled
        } catch (error: Exception) {
            _state.update {
                if (error is SessionExpiredException) it.copy(isCreatingCategory = false)
                else it.copy(isCreatingCategory = false, categoryFormErrors = SubirCartolaMessages.formErrors(error))
            }
            return
        }
        _state.update {
            it.copy(
                isCreatingCategory = false,
                catalog = CatalogState.Loaded(CatalogoCategorias(categories.categorias + category)),
                createdCategoryCount = it.createdCategoryCount + 1,
                categoriaId = category.id,
                errores = it.errores - Campo.Categoria,
            )
        }
    }

    // --- the summary (43)

    /** «Continuar»: the summary, once the app's own checks pass. The server still has the last word. */
    fun review() {
        val current = _state.value
        if (current.isSaving) return
        val errores = validate(current)
        _state.update {
            if (errores.isEmpty()) it.copy(paso = Paso.Resumen, errores = emptyMap(), aviso = null) else it.copy(errores = errores, aviso = null)
        }
    }

    /** «Editar» in the summary: back to the form with everything as it was. */
    fun backToForm() {
        if (_state.value.isSaving) return
        _state.update { it.copy(paso = Paso.Formulario, aviso = null) }
    }

    private fun validate(state: State): Map<Campo, String> = buildMap {
        if ((PesoInput.amount(state.monto) ?: 0L) <= 0L) put(Campo.Monto, RegistroManualMessages.AMOUNT_REQUIRED)
        val descripcion = state.descripcion.trim()
        when {
            descripcion.isEmpty() -> put(Campo.Descripcion, RegistroManualMessages.DESCRIPTION_REQUIRED)
            descripcion.length > RegistroManualMessages.MAX_DESCRIPTION -> put(Campo.Descripcion, RegistroManualMessages.DESCRIPTION_TOO_LONG)
        }
        if (state.fecha.isAfter(today())) put(Campo.Fecha, RegistroManualMessages.DATE_FUTURE)
        if (state.tipo == Tipo.Gasto && state.categoriaId == null) put(Campo.Categoria, RegistroManualMessages.CATEGORY_REQUIRED)
    }

    // --- saving

    /** The summary's confirm button: the one POST. It is ignored while a request is running. */
    suspend fun confirm() {
        val current = _state.value
        if (current.isSaving || current.paso != Paso.Resumen) return
        val movimiento = movimiento(current) ?: return
        _state.update { it.copy(isSaving = true, aviso = null) }
        try {
            api.registrarMovimientoManual(movimiento)
        } catch (cancelled: CancellationException) {
            _state.update { it.copy(isSaving = false) }
            throw cancelled
        } catch (error: Exception) {
            _state.update { it.copy(isSaving = false) }
            handleFailure(error)
            return
        }
        // The catalog stays; everything typed is gone.
        _state.update { State(fecha = today(), catalog = it.catalog, savedCount = it.savedCount + 1) }
    }

    private fun movimiento(state: State): NuevoMovimientoManual? {
        val monto = PesoInput.amount(state.monto) ?: return null
        val descripcion = state.descripcion.trim()
        return when (state.tipo) {
            Tipo.Ingreso -> NuevoMovimientoManual.Ingreso(state.fecha, descripcion, monto)
            Tipo.Gasto -> {
                val categoria = state.categoriaId?.let { (state.catalog as? CatalogState.Loaded)?.catalog?.categoria(it) } ?: return null
                NuevoMovimientoManual.Gasto(state.fecha, descripcion, monto, categoria)
            }
        }
    }

    private suspend fun handleFailure(error: Exception) {
        when (error) {
            is SessionExpiredException -> Unit
            is MovimientoManualException.Rechazado -> reject(error.code)
            is MovimientoManualException.PlusRequerido -> _state.update { it.copy(aviso = RegistroManualMessages.PLUS_REQUIRED) }
            is IOException -> _state.update { it.copy(aviso = RegistroManualMessages.SAVE_FAILED_CONNECTION) }
            else -> _state.update { it.copy(aviso = RegistroManualMessages.SAVE_FAILED) }
        }
    }

    /** A 400: the field its `code` names is marked and the form comes back with what was typed. */
    private suspend fun reject(code: String?) {
        val campo = RegistroManualMessages.campoDe(code)
        val text = RegistroManualMessages.fieldError(code)
        if (campo == null || text == null) {
            _state.update { it.copy(aviso = RegistroManualMessages.SAVE_FAILED) }
            return
        }
        _state.update {
            it.copy(
                paso = Paso.Formulario,
                errores = mapOf(campo to text),
                // The category is not in the catalog (or not in that bucket): pick again from a fresh one.
                categoriaId = if (campo == Campo.Categoria) null else it.categoriaId,
            )
        }
        if (campo == Campo.Categoria) loadCatalog()
    }
}
