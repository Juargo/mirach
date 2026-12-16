package app.mirachbudget.android.features.onboarding

import androidx.lifecycle.ViewModel
import app.mirachbudget.android.core.networking.MirachApi
import app.mirachbudget.android.core.networking.PerfilPredefinido
import app.mirachbudget.android.core.networking.ProductEvent
import app.mirachbudget.android.core.networking.SessionExpiredException
import app.mirachbudget.android.core.networking.sendEventQuietly
import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update

/**
 * The first-use onboarding (PER-01): monthly income, budget profile, first statement. The income is
 * optional and is saved together with the profile, in one request: the API requires `perfil` on
 * every save.
 */
class OnboardingViewModel(private val api: MirachApi) : ViewModel() {
    enum class Step { Ingreso, Perfil, Cartola }

    enum class Failure { Connection, Server }

    sealed interface SaveState {
        data object Idle : SaveState
        data object Saving : SaveState
        data class Failed(val failure: Failure) : SaveState
    }

    data class State(
        val step: Step = Step.Ingreso,
        /** The digits typed, without separators. */
        val incomeDigits: String = "",
        /** The card picked; the recommended profile until the stored one is known. */
        val selected: PerfilPredefinido? = PerfilPredefinido.P50_30_20,
        val save: SaveState = SaveState.Idle,
    ) {
        val income: Long? get() = PesoInput.amount(incomeDigits)
        val canContinueWithIncome: Boolean get() = (income ?: 0) > 0
        val canContinueWithProfile: Boolean get() = selected != null && save != SaveState.Saving
        val canGoBack: Boolean get() = step != Step.Ingreso && save != SaveState.Saving
    }

    private val _state = MutableStateFlow(State())
    val state: StateFlow<State> = _state

    /** Whether the server's profile was read, and what it was (`null` inside means a custom one). */
    private var storedKnown = false
    private var stored: PerfilPredefinido? = null

    /** The income the person confirmed with "Continuar"; `null` after skipping. */
    private var declaredIncome: Long? = null

    fun setIncome(text: String) = _state.update { it.copy(incomeDigits = PesoInput.digits(text)) }

    fun continueWithIncome() {
        val current = _state.value
        if (current.step != Step.Ingreso || !current.canContinueWithIncome) return
        declaredIncome = current.income
        _state.update { it.copy(step = Step.Perfil) }
    }

    /** «Prefiero que lo calcule la app»: nothing is declared, whatever was typed. */
    fun skipIncome() {
        if (_state.value.step != Step.Ingreso) return
        declaredIncome = null
        _state.update { it.copy(step = Step.Perfil, incomeDigits = "") }
    }

    /**
     * Preselects what the server has. A failed reading is not shown: the recommended profile stays
     * selected and the save sends it.
     */
    suspend fun loadProfile() {
        if (storedKnown) return
        val perfil = try {
            api.perfilPresupuesto()
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (e: Exception) {
            return
        }
        storedKnown = true
        stored = perfil
        _state.update { it.copy(selected = perfil) }
    }

    fun select(perfil: PerfilPredefinido) = _state.update {
        if (it.save == SaveState.Saving) it else it.copy(selected = perfil, save = SaveState.Idle)
    }

    /**
     * One request with the profile and, when declared, the income. Nothing to send when the person
     * skipped the income and kept the profile the server already has.
     */
    suspend fun saveAndContinue() {
        val current = _state.value
        val selected = current.selected
        if (current.step != Step.Perfil || !current.canContinueWithProfile || selected == null) return
        val income = declaredIncome
        if (income == null && storedKnown && stored == selected) {
            _state.update { it.copy(step = Step.Cartola) }
            return
        }
        _state.update { it.copy(save = SaveState.Saving) }
        try {
            stored = if (income != null) api.cambiarPerfilPresupuesto(selected, income) else api.cambiarPerfilPresupuesto(selected)
            storedKnown = true
            _state.update { it.copy(save = SaveState.Idle, step = Step.Cartola) }
        } catch (cancelled: CancellationException) {
            _state.update { it.copy(save = SaveState.Idle) }
            throw cancelled
        } catch (e: Exception) {
            val save = when (e) {
                // The relay already signs out: no message here.
                is SessionExpiredException -> SaveState.Idle
                is IOException -> SaveState.Failed(Failure.Connection)
                else -> SaveState.Failed(Failure.Server)
            }
            _state.update { it.copy(save = save) }
        }
    }

    /** The step last reported, so a recomposition or a rotation does not report it twice. */
    private var reportedStep: Step? = null

    /**
     * The screen shows [State.step]: sends `onboarding_paso` once per showing (going back and
     * forward reports the step again). A failed send is dropped.
     */
    suspend fun stepShown() {
        val step = _state.value.step
        if (step == reportedStep) return
        reportedStep = step
        api.sendEventQuietly(ProductEvent.OnboardingStepShown(ProductEvent.OnboardingStepShown.Step.valueOf(step.name)))
    }

    fun back() = _state.update {
        if (!it.canGoBack) it else it.copy(step = Step.entries[it.step.ordinal - 1], save = SaveState.Idle)
    }
}
