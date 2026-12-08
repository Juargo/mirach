package app.mirachbudget.android.features.onboarding

import app.mirachbudget.android.core.networking.MirachApi
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.update

/**
 * Decides whether the signed-in account starts with the first-use onboarding (PER-01).
 *
 * An account the app just created without sign-in always gets it. Any other account gets it when it
 * is empty (no declared income and no month with movements) and it was not seen on this device. The
 * server stores no "onboarding done" yet, so this is deduced on the device.
 */
class OnboardingGate(private val api: MirachApi, private val store: OnboardingSeenStore) {
    enum class Phase {
        /** Reading the account to decide: show neither the onboarding nor the tabs. */
        Checking,
        Needed,
        NotNeeded,
    }

    private data class Known(val decided: Map<String, Phase> = emptyMap(), val createdHere: Set<String> = emptySet())

    private val known = MutableStateFlow(Known())

    /** What to show for this account right now. An account already seen needs no reading. */
    fun currentPhase(userId: String): Phase = resolve(userId, known.value)

    fun phase(userId: String): Flow<Phase> = known.map { resolve(userId, it) }

    private fun resolve(userId: String, known: Known): Phase = known.decided[userId] ?: when {
        store.isSeen(userId) -> Phase.NotNeeded
        userId in known.createdHere -> Phase.Needed
        else -> Phase.Checking
    }

    /** "Continuar sin cuenta" just created this account: it is new, no reading needed. */
    fun accountCreatedHere(userId: String) = known.update { it.copy(createdHere = it.createdHere + userId) }

    /**
     * Resolves [Phase.Checking]. An account with data is marked as seen, so the next launches skip
     * the reading. A failed reading shows the app without marking anything: it is asked again on the
     * next launch.
     */
    suspend fun evaluate(userId: String) {
        if (currentPhase(userId) != Phase.Checking) return
        val phase = try {
            val empty = coroutineScope {
                val ingreso = async { api.ingresoDeclarado() }
                val periodos = async { api.periodos() }
                ingreso.await() == null && periodos.await().isEmpty()
            }
            if (!empty) store.markSeen(userId)
            if (empty) Phase.Needed else Phase.NotNeeded
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (e: Exception) {
            Phase.NotNeeded
        }
        known.update { it.copy(decided = it.decided + (userId to phase)) }
    }

    /** The person left the last step, by either action. */
    fun finish(userId: String) {
        store.markSeen(userId)
        known.update { Known(decided = it.decided + (userId to Phase.NotNeeded), createdHere = it.createdHere - userId) }
    }
}
