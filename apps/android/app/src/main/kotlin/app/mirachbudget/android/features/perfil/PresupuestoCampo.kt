package app.mirachbudget.android.features.perfil

import app.mirachbudget.android.core.networking.SessionExpiredException
import app.mirachbudget.android.features.perfil.PerfilViewModel.Failure
import java.io.IOException

/** Load state shared by the screens that change one field of the saved budget (48 and 51). */
sealed interface PresupuestoLoad {
    data object Loading : PresupuestoLoad
    data object Loaded : PresupuestoLoad
    data class Failed(val failure: Failure) : PresupuestoLoad
}

/** Save state shared by the same screens. */
sealed interface PresupuestoSave {
    data object Idle : PresupuestoSave
    data object Saving : PresupuestoSave
    data class Failed(val failure: Failure) : PresupuestoSave
}

/** `null` for what needs no message here: an expired session, because the relay already signs out. */
internal fun Exception.toPresupuestoFailure(): Failure? = when (this) {
    is SessionExpiredException -> null
    is IOException -> Failure.Connection
    else -> Failure.Server
}
