package app.mirachbudget.android.features.ingresos

import androidx.lifecycle.ViewModel
import app.mirachbudget.android.core.networking.Ingreso
import app.mirachbudget.android.core.networking.IngresosMes
import app.mirachbudget.android.core.networking.MirachApi
import app.mirachbudget.android.core.networking.Periodo
import app.mirachbudget.android.core.networking.ReclasificarException
import app.mirachbudget.android.core.networking.SessionExpiredException
import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update

/**
 * State of "Ingresos del mes" (port of iOS `IngresosViewModel`): the incomes of one month at a time,
 * ignoring one of them (MOV-04) and deleting one typed by hand (MOV-10). The totals are the API's:
 * after a change the list is read again, never computed. [onChanged] runs once per change that went
 * through, so the Resumen reads its figures again.
 */
class IngresosViewModel(
    private val api: MirachApi,
    periodo: Periodo,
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
        data class Loaded(val mes: IngresosMes) : Content
        data class Failed(val failure: Failure) : Content
    }

    /** «Deshacer» of an ignore toggle: the same call with the value the income had before. */
    data class IgnoreUndo(val transaccionId: String, val ignorado: Boolean)

    /** What the last change (or its undo) said: «Movimiento ignorado» with «Deshacer», or what went wrong. */
    data class Notice(val text: String, val undo: IgnoreUndo? = null, val isFailure: Boolean = false)

    data class State(
        val content: Content = Content.Loading,
        /** The month on screen (or being loaded). */
        val periodo: Periodo,
        /** Months with movements, most recent first; empty until loaded or if that call failed. */
        val periodos: List<Periodo> = emptyList(),
        val isRefreshing: Boolean = false,
        /** Set when a refresh failed and the list on screen is the previous answer. */
        val refreshNotice: String? = null,
        /** The income whose actions are showing (a tap on its row). */
        val chosen: Ingreso? = null,
        val notice: Notice? = null,
        /** A manual income waiting for the person to confirm its deletion. */
        val pendingDeletion: Ingreso? = null,
        /** A change or its undo is on its way; another one waits. */
        val isUpdating: Boolean = false,
    ) {
        /** The next older month that has data (the list is most recent first), if any. */
        val anterior: Periodo? get() = neighbour(offset = 1)

        /** The next newer month that has data, if any. */
        val siguiente: Periodo? get() = neighbour(offset = -1)

        private fun neighbour(offset: Int): Periodo? {
            val index = periodos.indexOf(periodo)
            if (index < 0) return null
            return periodos.getOrNull(index + offset)
        }
    }

    private val _state = MutableStateFlow(State(periodo = periodo))
    val state: StateFlow<State> = _state

    /** Bumped on every request so a late answer for an older choice is dropped. */
    private var generation = 0
    private var needsLoad = true

    /** Runs [load] unless the screen already finished one: a load cancelled midway must run again. */
    suspend fun loadIfNeeded() {
        if (needsLoad) load()
    }

    suspend fun load() {
        _state.update { it.copy(content = Content.Loading, refreshNotice = null) }
        coroutineScope {
            val months = async { fetchPeriodos() }
            fetch(_state.value.periodo)
            months.await()?.let { list -> _state.update { it.copy(periodos = list) } }
        }
    }

    /** "Reintentar": the same query that failed, again. */
    suspend fun retry() {
        _state.update { it.copy(content = Content.Loading, refreshNotice = null) }
        fetch(_state.value.periodo)
        if (_state.value.periodos.isEmpty()) fetchPeriodos()?.let { list -> _state.update { it.copy(periodos = list) } }
    }

    /** Pull to refresh: repeats the query without blanking the list, and keeps it if it fails. */
    suspend fun refresh() {
        if (_state.value.content !is Content.Loaded) return retry()
        _state.update { it.copy(isRefreshing = true) }
        try {
            fetch(_state.value.periodo, keepContentOnFailure = true)
        } finally {
            _state.update { it.copy(isRefreshing = false) }
        }
    }

    suspend fun select(periodo: Periodo) {
        _state.update { it.copy(content = Content.Loading, refreshNotice = null) }
        fetch(periodo)
    }

    // --- ignore an income (MOV-04)

    fun choose(ingreso: Ingreso) {
        if (_state.value.isUpdating) return
        _state.update { it.copy(chosen = ingreso) }
    }

    fun dismissChoice() = _state.update { it.copy(chosen = null) }

    /**
     * «Ignorar movimiento» / «Volver a contarlo»: the opposite of what [ingreso] is now. It takes the income itself
     * because the dialog clears `chosen` as it closes, before this runs.
     */
    suspend fun toggleIgnored(ingreso: Ingreso) {
        if (_state.value.isUpdating) return
        val target = !ingreso.ignorado
        _state.update { it.copy(chosen = null, notice = null, isUpdating = true) }
        try {
            api.ignorarMovimiento(ingreso.id, target)
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (error: Exception) {
            handleIgnoreFailure(error)
            return
        } finally {
            _state.update { it.copy(isUpdating = false) }
        }
        _state.update { it.copy(notice = Notice(IngresosMessages.ignoredNotice(target), undo = IgnoreUndo(ingreso.id, ingreso.ignorado))) }
        onChanged()
        fetch(_state.value.periodo, keepContentOnFailure = true)
    }

    /** «Deshacer»: the same call as the toggle, sent the other way. */
    suspend fun undo() {
        val current = _state.value
        val undo = current.notice?.undo ?: return
        if (current.isUpdating) return
        _state.update { it.copy(isUpdating = true) }
        try {
            api.ignorarMovimiento(undo.transaccionId, undo.ignorado)
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (error: Exception) {
            if (error !is SessionExpiredException) {
                _state.update { it.copy(notice = Notice(IngresosMessages.undoFailed(connection = error is IOException), isFailure = true)) }
            }
            return
        } finally {
            _state.update { it.copy(isUpdating = false) }
        }
        _state.update { it.copy(notice = null) }
        onChanged()
        fetch(_state.value.periodo, keepContentOnFailure = true)
    }

    // --- delete a manual income (MOV-10)

    /** «Eliminar movimiento» in the income's actions: only one typed by hand, and only after the confirmation. */
    fun askToDelete(ingreso: Ingreso) {
        if (_state.value.isUpdating || !ingreso.isManual) return
        _state.update { it.copy(chosen = null, pendingDeletion = ingreso) }
    }

    fun cancelDeletion() = _state.update { it.copy(pendingDeletion = null) }

    /** «Eliminar» in the confirmation. A 404 means it is gone already. The list and the Resumen are read again, never edited here. */
    suspend fun confirmDeletion() {
        val current = _state.value
        val ingreso = current.pendingDeletion?.takeIf { !current.isUpdating && it.isManual } ?: return
        _state.update { it.copy(pendingDeletion = null, notice = null, isUpdating = true) }
        try {
            api.eliminarMovimientoManual(ingreso.id)
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (error: Exception) {
            when (error) {
                is ReclasificarException.MovementNotFound -> {
                    _state.update { it.copy(notice = Notice(IngresosMessages.MOVEMENT_GONE, isFailure = true)) }
                    onChanged()
                    _state.update { it.copy(isUpdating = false) }
                    fetch(_state.value.periodo, keepContentOnFailure = true)
                    return
                }
                is SessionExpiredException -> Unit
                else -> _state.update { it.copy(notice = Notice(IngresosMessages.deleteFailed(connection = error is IOException), isFailure = true)) }
            }
            return
        } finally {
            _state.update { it.copy(isUpdating = false) }
        }
        _state.update { it.copy(notice = Notice(IngresosMessages.DELETED_NOTICE)) }
        onChanged()
        fetch(_state.value.periodo, keepContentOnFailure = true)
    }

    private suspend fun handleIgnoreFailure(error: Exception) {
        when (error) {
            is ReclasificarException.MovementNotFound -> {
                _state.update { it.copy(notice = Notice(IngresosMessages.MOVEMENT_GONE, isFailure = true)) }
                fetch(_state.value.periodo, keepContentOnFailure = true)
            }
            is SessionExpiredException -> Unit
            else -> _state.update { it.copy(notice = Notice(IngresosMessages.ignoreFailed(connection = error is IOException), isFailure = true)) }
        }
    }

    /**
     * Any answer that is still current marks the screen as loaded; a cancelled call does not (it is
     * rethrown), so the next appearance runs again. A request that a newer one took over, or an
     * expired session, report nothing.
     */
    private suspend fun fetch(periodo: Periodo, keepContentOnFailure: Boolean = false) {
        _state.update { it.copy(periodo = periodo) }
        generation += 1
        val mine = generation
        try {
            val mes = api.ingresosMes(periodo)
            if (mine != generation) return
            needsLoad = false
            _state.update { it.copy(content = Content.Loaded(mes), refreshNotice = null) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (error: Exception) {
            if (mine != generation || error is SessionExpiredException) return
            needsLoad = false
            if (keepContentOnFailure) {
                _state.update { it.copy(refreshNotice = IngresosMessages.REFRESH_FAILED) }
            } else {
                _state.update { it.copy(content = Content.Failed(if (error is IOException) Failure.Connection else Failure.Server)) }
            }
        }
    }

    private suspend fun fetchPeriodos(): List<Periodo>? = try {
        api.periodos()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (_: Exception) {
        null
    }
}
