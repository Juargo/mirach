package app.mirachbudget.android.features.cartolassubidas

import androidx.lifecycle.ViewModel
import app.mirachbudget.android.core.networking.CartolaDetalle
import app.mirachbudget.android.core.networking.CartolaNotFoundException
import app.mirachbudget.android.core.networking.MirachApi
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update

/**
 * State of the detail of one import. Deleting goes through [list], the list's own deletion, so the
 * request, the notification to the other screens and the list's refresh are exactly the same.
 */
class CartolaDetalleViewModel(
    private val api: MirachApi,
    private val id: String,
    private val list: CartolasSubidasViewModel,
) : ViewModel() {
    sealed interface Content {
        data object Loading : Content
        data class Loaded(val detalle: CartolaDetalle) : Content
        data class Failed(val failure: CartolasSubidasViewModel.Failure) : Content
    }

    /** Why the detail has to close. */
    enum class Closed { Deleted, Gone }

    data class State(
        val content: Content = Content.Loading,
        val confirmingDeletion: Boolean = false,
        val isDeleting: Boolean = false,
        /** Set when deleting failed: the detail stays open to try again. */
        val deleteFailure: CartolasSubidasViewModel.Message? = null,
        val closed: Closed? = null,
    )

    private val _state = MutableStateFlow(State())
    val state: StateFlow<State> = _state

    /** Bumped on every request so a late answer for an older one is dropped. */
    private var generation = 0
    private var needsLoad = true

    suspend fun loadIfNeeded() {
        if (needsLoad) load()
    }

    suspend fun load() {
        _state.update { it.copy(content = Content.Loading) }
        generation += 1
        val mine = generation
        try {
            val detalle = api.cartolaDetalle(id)
            if (mine != generation) return
            needsLoad = false
            _state.update { it.copy(content = Content.Loaded(detalle)) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: CartolaNotFoundException) {
            if (mine != generation) return
            needsLoad = false
            list.gone(id)
            _state.update { it.copy(closed = Closed.Gone) }
        } catch (error: Exception) {
            if (mine != generation) return
            val failure = cartolaFailure(error) ?: return
            needsLoad = false
            _state.update { it.copy(content = Content.Failed(failure)) }
        }
    }

    /** "Reintentar". */
    suspend fun retry() = load()

    fun requestDeletion() {
        if (_state.value.content is Content.Loaded && !_state.value.isDeleting) _state.update { it.copy(confirmingDeletion = true) }
    }

    fun cancelDeletion() = _state.update { it.copy(confirmingDeletion = false) }

    suspend fun confirmDeletion() {
        _state.update { it.copy(confirmingDeletion = false) }
        val cartola = (_state.value.content as? Content.Loaded)?.detalle?.cartola ?: return
        if (_state.value.isDeleting) return
        _state.update { it.copy(isDeleting = true, deleteFailure = null) }
        try {
            when (val result = list.confirmDeletion(cartola)) {
                CartolasSubidasViewModel.Message.Deleted -> _state.update { it.copy(closed = Closed.Deleted) }
                CartolasSubidasViewModel.Message.AlreadyGone -> _state.update { it.copy(closed = Closed.Gone) }
                CartolasSubidasViewModel.Message.Failed -> _state.update { it.copy(deleteFailure = result) }
                null -> Unit
            }
        } finally {
            _state.update { it.copy(isDeleting = false) }
        }
    }
}
