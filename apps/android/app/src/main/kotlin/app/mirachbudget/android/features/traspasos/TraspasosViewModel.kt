package app.mirachbudget.android.features.traspasos

import androidx.lifecycle.ViewModel
import app.mirachbudget.android.core.networking.MirachApi
import app.mirachbudget.android.core.networking.Periodo
import app.mirachbudget.android.core.networking.SessionExpiredException
import app.mirachbudget.android.core.networking.TraspasoException
import app.mirachbudget.android.core.networking.TraspasoSugerido
import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update

/**
 * State of screen 25 «Confirmar traspaso propio»: the month's suggested pairs, confirming or discarding
 * each one, and «Deshacer» for a confirmation. [periodo] `null` lets the API pick the latest month; the
 * answer names it. [onChanged] runs after the data other screens show changed (a confirmation, an undo, a
 * discard), so they read it again: the app never recomputes a total.
 */
class TraspasosViewModel(
    private val api: MirachApi,
    private val periodo: Periodo?,
    private val onChanged: () -> Unit = {},
) : ViewModel() {
    enum class Failure {
        /** No answer from the server (offline, timeout). */
        Connection,

        /** The server answered with something the app cannot use (non-2xx, unexpected body). */
        Server,
    }

    sealed interface Content {
        data object Loading : Content

        /** An empty list is a loaded one: the screen says there is nothing to confirm. */
        data class Loaded(val periodo: Periodo, val sugerencias: List<TraspasoSugerido>) : Content
        data class Failed(val failure: Failure) : Content
    }

    /** What the last write says. [undoTransferId] is set only for a confirmation: the id `DELETE /api/traspasos/{id}` needs. */
    data class Notice(val text: String, val isFailure: Boolean, val undoTransferId: String? = null)

    data class State(
        val content: Content = Content.Loading,
        val notice: Notice? = null,
        /** Keys of the pairs (or the undo) whose request is running: their buttons are disabled. */
        val busy: Set<String> = emptySet(),
    )

    private val _state = MutableStateFlow(State())
    val state: StateFlow<State> = _state

    /** Bumped on every list request so a late answer for an older one is dropped. */
    private var generation = 0
    private var needsLoad = true

    /** Runs [load] unless the screen already finished one: a load cancelled midway must run again. */
    suspend fun loadIfNeeded() {
        if (needsLoad) load()
    }

    suspend fun load() {
        _state.update { it.copy(content = Content.Loading) }
        fetch()
    }

    /** «Reintentar»: the same query that failed, again. */
    suspend fun retry() = load()

    /** «Confirmar»: the pair leaves the list and «Traspaso confirmado» offers «Deshacer». */
    suspend fun confirm(pair: TraspasoSugerido) = write(pair.key) {
        val id = api.confirmarTraspaso(pair.cargo.id, pair.abono.id)
        remove(pair)
        _state.update { it.copy(notice = Notice(TraspasosMessages.CONFIRMED_NOTICE, isFailure = false, undoTransferId = id)) }
        onChanged()
    }

    /** «No es traspaso»: permanent, so the notice has no «Deshacer» (the API has no undo for it). */
    suspend fun discard(pair: TraspasoSugerido) = write(pair.key) {
        api.descartarTraspaso(pair.cargo.id, pair.abono.id)
        remove(pair)
        _state.update { it.copy(notice = Notice(TraspasosMessages.DISCARDED_NOTICE, isFailure = false)) }
        onChanged()
    }

    /** «Deshacer» a confirmation: the transfer is deleted and the pairs are read again from the API. */
    suspend fun undo() {
        val id = _state.value.notice?.undoTransferId ?: return
        write(UNDO_KEY) {
            api.deshacerTraspaso(id)
            _state.update { it.copy(notice = null) }
            onChanged()
            fetch(keepContentOnFailure = true)
        }
    }

    /** Runs one write at a time per [key]; every refusal says what happened, and the list is read again when the data moved under it. */
    private suspend fun write(key: String, action: suspend () -> Unit) {
        if (key in _state.value.busy) return
        _state.update { it.copy(busy = it.busy + key) }
        try {
            action()
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (error: Exception) {
            refused(error)
        } finally {
            _state.update { it.copy(busy = it.busy - key) }
        }
    }

    private suspend fun refused(error: Exception) {
        val (text, reload) = when (error) {
            // The root is already switching to sign-in.
            is SessionExpiredException -> return
            is TraspasoException.AlreadyConfirmed -> TraspasosMessages.ALREADY_CONFIRMED to true
            is TraspasoException.NotFound -> TraspasosMessages.MOVEMENT_GONE to true
            is TraspasoException.NoLongerValid -> TraspasosMessages.NO_LONGER_VALID to true
            is IOException -> TraspasosMessages.SAVE_FAILED_CONNECTION to false
            else -> TraspasosMessages.SAVE_FAILED to false
        }
        _state.update { it.copy(notice = Notice(text, isFailure = true)) }
        if (reload) fetch(keepContentOnFailure = true)
    }

    private fun remove(pair: TraspasoSugerido) = _state.update { state ->
        val content = state.content
        if (content is Content.Loaded) state.copy(content = content.copy(sugerencias = content.sugerencias.filterNot { it.key == pair.key })) else state
    }

    /** Any answer that is still current marks the screen as loaded; a cancelled call does not (it is rethrown). */
    private suspend fun fetch(keepContentOnFailure: Boolean = false) {
        generation += 1
        val mine = generation
        try {
            val answer = api.traspasosSugeridos(periodo)
            if (mine != generation) return
            needsLoad = false
            _state.update { it.copy(content = Content.Loaded(answer.periodo, answer.sugerencias)) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (error: Exception) {
            if (mine != generation) return
            val failure = when (error) {
                is SessionExpiredException -> return
                is IOException -> Failure.Connection
                else -> Failure.Server
            }
            needsLoad = false
            if (!keepContentOnFailure) _state.update { it.copy(content = Content.Failed(failure)) }
        }
    }

    private companion object {
        const val UNDO_KEY = "undo"
    }
}
