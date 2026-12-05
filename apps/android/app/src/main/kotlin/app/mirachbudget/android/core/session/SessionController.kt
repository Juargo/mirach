package app.mirachbudget.android.core.session

import android.util.Log
import app.mirachbudget.android.core.networking.ApiKeyRejectedException
import app.mirachbudget.android.core.networking.MergeOriginInvalidException
import app.mirachbudget.android.core.networking.MirachApi
import app.mirachbudget.android.core.networking.SessionExpiredException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.withTimeoutOrNull

/** Owns "who is signed in" for the whole app. The root screen only draws [phase]. */
class SessionController(
    private val api: MirachApi,
    private val store: SessionStore,
) {
    sealed interface Phase {
        /** Checking a saved session with the server (or nothing decided yet). */
        data object Validating : Phase
        data object SignedOut : Phase
        data class SignedIn(val userId: String) : Phase

        /** A saved session exists but the server could not be reached: offer retry. */
        data object ConnectionFailed : Phase

        /** The server rejected the app's own client key: no sign-in can fix it. */
        data object Misconfigured : Phase
    }

    /** Outcome of the last merge of the parked anonymous data (ADR-014). */
    enum class MergeState {
        Idle,
        Merging,
        Merged,

        /** The request failed; the parked session is kept so the person can try again. */
        Failed,

        /** The server no longer knows the parked account; the parked session was cleared. */
        Unavailable,
    }

    private val _phase = MutableStateFlow<Phase>(Phase.Validating)
    val phase: StateFlow<Phase> = _phase

    private val _isAnonymous = MutableStateFlow(false)

    /** The stored session belongs to an account with no Google identity yet (ADR-013). */
    val isAnonymous: StateFlow<Boolean> = _isAnonymous

    private val _hasParkedAnonymousSession = MutableStateFlow(store.loadAnonymousBackup() != null)

    /** An anonymous session is parked in its own slot (ADR-013) and has not been merged. */
    val hasParkedAnonymousSession: StateFlow<Boolean> = _hasParkedAnonymousSession

    private val _mergeState = MutableStateFlow(MergeState.Idle)

    /**
     * Lives here, not in a screen: the account switch rebuilds the screens while the merge that
     * follows it is still running.
     */
    val mergeState: StateFlow<MergeState> = _mergeState

    private val _mergeRevision = MutableStateFlow(0)

    /** Bumped after every merge that succeeded, so the data screens read again. */
    val mergeRevision: StateFlow<Int> = _mergeRevision

    /** Why the person is on the sign-in screen when it is not their own doing. */
    enum class SignedOutNotice { AccountDeleted }

    private val _signedOutNotice = MutableStateFlow<SignedOutNotice?>(null)

    /** Shown once on the sign-in screen; the next sign-in clears it. */
    val signedOutNotice: StateFlow<SignedOutNotice?> = _signedOutNotice

    /**
     * Extension point for screens that hold person-specific data (the staged statement arrives in
     * T6): they assign a callback to drop that data. Runs after every sign-out or expiry. Nothing
     * is registered yet.
     */
    var onSessionEnded: () -> Unit = {}

    /**
     * Startup: with a saved token ask `GET /api/auth/me`; without one go to sign-in. Idempotent:
     * it only acts while nothing has been decided yet, so activity recreation (rotation, theme)
     * never re-validates a working session. A start cancelled mid-flight leaves the phase
     * undecided, so the next call still validates.
     */
    suspend fun start() {
        if (_phase.value != Phase.Validating) return
        validate()
    }

    /** The explicit "Reintentar": the only way to validate again after [Phase.ConnectionFailed]. */
    suspend fun retry() {
        if (_phase.value != Phase.ConnectionFailed) return
        validate()
    }

    private suspend fun validate() {
        val stored = store.load()
        _isAnonymous.value = stored?.isAnonymous == true
        val validatedToken = stored?.token
        if (validatedToken == null) {
            _phase.value = Phase.SignedOut
            return
        }
        _phase.value = Phase.Validating
        try {
            _phase.value = Phase.SignedIn(api.currentUser().userId)
        } catch (_: SessionExpiredException) {
            // The adapter also notifies the relay; whichever arrives second finds the session gone.
            sessionExpired(validatedToken)
        } catch (_: ApiKeyRejectedException) {
            // The session is probably fine; the app's key is not. Keep the session.
            _phase.value = Phase.Misconfigured
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            // No answer from the server (offline, timeout, 5xx): do NOT discard the session.
            _phase.value = Phase.ConnectionFailed
        }
    }

    /** Saves a fresh session and opens the signed-in area. Throws when the store refuses the write. */
    fun signIn(session: Session) {
        store.save(session)
        _isAnonymous.value = session.isAnonymous
        _signedOutNotice.value = null
        _phase.value = Phase.SignedIn(session.userId)
    }

    /**
     * Before entering an existing account: keeps the anonymous session in its own slot (not removed
     * by sign-out or by a 401) so its data can be recovered later. A no-op for a session that is not
     * anonymous. Throws when the store refuses the write, and then the caller must not sign in: the
     * anonymous data would be unreachable.
     */
    fun parkAnonymousSession() {
        val current = store.load()?.takeIf { it.isAnonymous } ?: return
        store.saveAnonymousBackup(current)
        _hasParkedAnonymousSession.value = true
    }

    /**
     * Replaces the current session with one of ANOTHER account. Everything tied to the previous
     * account (the staged statement) is dropped, as on any session end. Throws when the store
     * refuses the write; the previous session then stays.
     */
    fun switchAccount(session: Session) {
        signIn(session)
        onSessionEnded()
    }

    /**
     * «Unir a mi cuenta» and the end of «Entrar y unir datos»: sends the parked session's token to
     * the merge. Only for an ordinary session, and only on the person's explicit action (ADR-014);
     * a second call while one is out does nothing. On success, or when the server says the parked
     * data is gone, the parked session is cleared; on any other failure it is kept. A 401 is left
     * to the expiry relay and says nothing here.
     */
    suspend fun mergeParkedAnonymousSession() {
        if (_isAnonymous.value) return
        val parked = store.loadAnonymousBackup() ?: return
        val previous = _mergeState.value
        if (previous == MergeState.Merging || !_mergeState.compareAndSet(previous, MergeState.Merging)) return
        try {
            api.mergeAnonymousAccount(parked.token)
            clearParkedAnonymousSession()
            _mergeState.value = MergeState.Merged
            _mergeRevision.update { it + 1 }
        } catch (cancelled: CancellationException) {
            _mergeState.value = MergeState.Idle
            throw cancelled
        } catch (_: MergeOriginInvalidException) {
            clearParkedAnonymousSession()
            _mergeState.value = MergeState.Unavailable
        } catch (_: SessionExpiredException) {
            _mergeState.value = MergeState.Idle
        } catch (_: Exception) {
            _mergeState.value = MergeState.Failed
        }
    }

    private fun clearParkedAnonymousSession() {
        try {
            store.clearAnonymousBackup()
            _hasParkedAnonymousSession.value = false
        } catch (e: Exception) {
            // The parked session stays: a second try answers ORIGEN_INVALIDO and clears it then.
            Log.e(TAG, "Could not delete the parked anonymous session: ${e.javaClass.simpleName}")
        }
    }

    /**
     * "Cerrar sesión": revokes the session on the server, then signs out locally. The server call is
     * best effort: whatever happens to it (offline, 5xx, no answer within [timeoutMillis]) the
     * person ends up signed out and never sees an error. The request goes out while the token is
     * still stored; the cap keeps a cold server (about 50 s on the free tier) from holding the person.
     */
    suspend fun signOutRemotely(timeoutMillis: Long = LOGOUT_TIMEOUT_MILLIS) {
        try {
            withTimeoutOrNull(timeoutMillis) {
                try {
                    api.logout()
                } catch (cancelled: CancellationException) {
                    throw cancelled
                } catch (_: Exception) {
                    // Best effort.
                }
            }
        } finally {
            // Also when the screen that started this goes away mid-request.
            signOut()
        }
    }

    /** The server deleted the account: no token to revoke, only local state to drop, and a notice for sign-in. */
    fun accountDeleted() {
        _signedOutNotice.value = SignedOutNotice.AccountDeleted
        signOut()
    }

    /** Local sign-out only; [signOutRemotely] is the one that also tells the server. */
    fun signOut() {
        try {
            store.clear()
        } catch (e: Exception) {
            // Still show signed-out, but the token is still stored and would come back next launch.
            // Log the failure type only, never the token.
            Log.e(TAG, "Could not delete the saved session: ${e.javaClass.simpleName}")
        }
        _isAnonymous.value = false
        _mergeState.value = MergeState.Idle
        _phase.value = Phase.SignedOut
        onSessionEnded()
    }

    /**
     * The server rejected the session identified by [token]. Notifications arrive asynchronously,
     * so one can be late: it only applies if that token is STILL the current session, otherwise a
     * stale 401 would sign the person out of a newer sign-in.
     */
    fun sessionExpired(token: String) {
        if (store.load()?.token != token) return
        signOut()
    }

    private companion object {
        const val TAG = "MirachSession"
        const val LOGOUT_TIMEOUT_MILLIS = 5_000L
    }
}
