package app.mirachbudget.android.features.perfil

import androidx.lifecycle.ViewModel
import app.mirachbudget.android.core.networking.CambioPresupuesto
import app.mirachbudget.android.core.networking.MirachApi
import app.mirachbudget.android.core.networking.PresupuestoGuardado
import app.mirachbudget.android.features.onboarding.PesoInput
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update

/**
 * State of "Ingreso mensual" (screen 48, PER-02): the declared income as typed digits. [onSaved] runs
 * once per successful save: the caller closes the screen and reloads Inicio.
 */
class IngresoMensualViewModel(
    private val api: MirachApi,
    private val onSaved: () -> Unit = {},
) : ViewModel() {
    data class State(
        val load: PresupuestoLoad = PresupuestoLoad.Loading,
        val stored: PresupuestoGuardado? = null,
        /** What the person typed: ASCII digits only, no leading zeros. */
        val digits: String = "",
        val save: PresupuestoSave = PresupuestoSave.Idle,
    ) {
        val amount: Long? get() = PesoInput.amount(digits)

        /** A positive amount that differs from the saved one, with nothing in flight. */
        val canSave: Boolean
            get() = load == PresupuestoLoad.Loaded && (amount ?: 0L) > 0L && amount != stored?.ingresoDeclarado && save != PresupuestoSave.Saving
    }

    private val _state = MutableStateFlow(State())
    val state: StateFlow<State> = _state

    /** Opening the screen and "Reintentar". */
    suspend fun load() {
        _state.update { it.copy(load = PresupuestoLoad.Loading) }
        try {
            val stored = api.presupuestoGuardado()
            _state.update { it.copy(load = PresupuestoLoad.Loaded, stored = stored, digits = stored.ingresoDeclarado?.toString().orEmpty()) }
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

    /** Typing: local only, digits only, and locked while a save is out. */
    fun onDigits(text: String) = _state.update {
        if (it.load != PresupuestoLoad.Loaded || it.save == PresupuestoSave.Saving) it else it.copy(digits = PesoInput.digits(text), save = PresupuestoSave.Idle)
    }

    /** "Guardar": sends only the income (with the saved profile). A failure keeps what was typed. */
    suspend fun save() {
        val current = _state.value
        val stored = current.stored
        val amount = current.amount
        if (!current.canSave || stored == null || amount == null) return
        _state.update { it.copy(save = PresupuestoSave.Saving) }
        try {
            val saved = api.cambiarPresupuesto(stored, CambioPresupuesto.Ingreso(amount))
            _state.update { it.copy(stored = saved, digits = saved.ingresoDeclarado?.toString().orEmpty(), save = PresupuestoSave.Idle) }
            onSaved()
        } catch (cancelled: CancellationException) {
            _state.update { it.copy(save = PresupuestoSave.Idle) }
            throw cancelled
        } catch (e: Exception) {
            _state.update { it.copy(save = e.toPresupuestoFailure()?.let(PresupuestoSave::Failed) ?: PresupuestoSave.Idle) }
        }
    }
}
