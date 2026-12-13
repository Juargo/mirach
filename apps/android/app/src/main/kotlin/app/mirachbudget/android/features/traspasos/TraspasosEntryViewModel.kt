package app.mirachbudget.android.features.traspasos

import androidx.lifecycle.ViewModel
import app.mirachbudget.android.core.networking.MirachApi
import app.mirachbudget.android.core.networking.Periodo
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/**
 * How many suggested transfers a host screen (Movimientos, Subir cartola) can offer to review. The entry
 * is hidden (count 0) when the call fails or returns none: it never blocks the screen it sits on.
 */
class TraspasosEntryViewModel(private val api: MirachApi) : ViewModel() {
    private val _count = MutableStateFlow(0)
    val count: StateFlow<Int> = _count

    /** Bumped on every request so a late answer for an older month is dropped. */
    private var generation = 0

    /** Asks for [periodo] (`null`: the latest month). */
    suspend fun refresh(periodo: Periodo?) {
        generation += 1
        val mine = generation
        val found = try {
            api.traspasosSugeridos(periodo).sugerencias.size
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            0
        }
        if (mine == generation) _count.value = found
    }
}
