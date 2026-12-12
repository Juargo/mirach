package app.mirachbudget.android.features.perfil

import androidx.lifecycle.ViewModel
import app.mirachbudget.android.core.networking.CambioPresupuesto
import app.mirachbudget.android.core.networking.MirachApi
import app.mirachbudget.android.core.networking.PresupuestoGuardado
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update

/**
 * State of "Inicio del mes" (screen 51, PER-08): the cut-off day, 1 to 28. [onSaved] runs once per
 * successful save: the caller closes the screen and reloads Inicio.
 */
class InicioMesViewModel(
    private val api: MirachApi,
    private val onSaved: () -> Unit = {},
) : ViewModel() {
    data class State(
        val load: PresupuestoLoad = PresupuestoLoad.Loading,
        val stored: PresupuestoGuardado? = null,
        /** The day the person tapped; starts as the saved one. */
        val selected: Int? = null,
        val save: PresupuestoSave = PresupuestoSave.Idle,
    ) {
        /** Only a different day, with nothing in flight. */
        val canSave: Boolean
            get() = load == PresupuestoLoad.Loaded && selected != null && selected != stored?.diaCorte && save != PresupuestoSave.Saving
    }

    private val _state = MutableStateFlow(State())
    val state: StateFlow<State> = _state

    /** Opening the screen and "Reintentar". */
    suspend fun load() {
        _state.update { it.copy(load = PresupuestoLoad.Loading) }
        try {
            val stored = api.presupuestoGuardado()
            _state.update { it.copy(load = PresupuestoLoad.Loaded, stored = stored, selected = stored.diaCorte) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (e: Exception) {
            e.toPresupuestoFailure()?.let { failure -> _state.update { it.copy(load = PresupuestoLoad.Failed(failure)) } }
        }
    }

    /** Called when the screen is composed: loads once, and finishes a load that was cancelled with the screen. */
    suspend fun loadIfNeeded() {
        if (_state.value.load != PresupuestoLoad.Loaded) load()
    }

    /** A tap on a day: local only, within 1 to 28, and locked while a save is out. */
    fun select(day: Int) = _state.update {
        if (it.load != PresupuestoLoad.Loaded || it.save == PresupuestoSave.Saving || day !in DAYS) it else it.copy(selected = day, save = PresupuestoSave.Idle)
    }

    /** "Guardar": sends only the day (with the saved profile). A failure keeps the selection. */
    suspend fun save() {
        val current = _state.value
        val stored = current.stored
        val day = current.selected
        if (!current.canSave || stored == null || day == null) return
        _state.update { it.copy(save = PresupuestoSave.Saving) }
        try {
            val saved = api.cambiarPresupuesto(stored, CambioPresupuesto.DiaCorte(day))
            _state.update { it.copy(stored = saved, selected = saved.diaCorte, save = PresupuestoSave.Idle) }
            onSaved()
        } catch (cancelled: CancellationException) {
            _state.update { it.copy(save = PresupuestoSave.Idle) }
            throw cancelled
        } catch (e: Exception) {
            _state.update { it.copy(save = e.toPresupuestoFailure()?.let(PresupuestoSave::Failed) ?: PresupuestoSave.Idle) }
        }
    }

    companion object {
        /** The days a month may start on (PER-08). */
        val DAYS: List<Int> = (1..28).toList()
    }
}
