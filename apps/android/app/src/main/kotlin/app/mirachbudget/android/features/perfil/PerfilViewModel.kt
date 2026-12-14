package app.mirachbudget.android.features.perfil

import androidx.lifecycle.ViewModel
import app.mirachbudget.android.core.networking.AccountAlreadyExistsException
import app.mirachbudget.android.core.networking.ApiException
import app.mirachbudget.android.core.networking.ApiKeyRejectedException
import app.mirachbudget.android.core.networking.ConfirmationRejectedException
import app.mirachbudget.android.core.networking.CurrentUser
import app.mirachbudget.android.core.networking.InvalidNameException
import app.mirachbudget.android.core.networking.MirachApi
import app.mirachbudget.android.core.networking.PlanCuenta
import app.mirachbudget.android.core.networking.SessionExpiredException
import app.mirachbudget.android.core.networking.SignInUnavailableException
import app.mirachbudget.android.core.session.SessionController
import app.mirachbudget.android.features.signin.GoogleSignInLauncher
import app.mirachbudget.android.features.signin.GoogleSignInResult
import java.io.IOException
import java.time.Clock
import java.time.LocalDate
import java.time.ZoneOffset
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.withContext

/**
 * State of "Perfil": the name to edit, the email to show, the statement consent, the two session
 * actions and, for an anonymous account, linking it with Google (ADR-013) and merging its parked
 * data (ADR-014). [googleConfigured] is false when the build has no web client ID.
 */
class PerfilViewModel(
    private val api: MirachApi,
    private val session: SessionController,
    private val googleConfigured: Boolean = false,
    /** Names the export file with the current UTC date. */
    private val clock: Clock = Clock.systemUTC(),
) : ViewModel() {
    enum class Failure {
        /** No answer from the server (offline, timeout). */
        Connection,

        /** The server answered with something the app cannot use. */
        Server,
    }

    sealed interface LoadState {
        data object Loading : LoadState
        data object Loaded : LoadState
        data class Failed(val failure: Failure) : LoadState
    }

    enum class SaveFailure { InvalidName, Connection, Server }

    sealed interface SaveState {
        data object Idle : SaveState
        data object Saving : SaveState
        data object Saved : SaveState
        data class Failed(val failure: SaveFailure) : SaveState
    }

    enum class DeleteFailure {
        /** The server did not take the word (nothing was deleted). */
        ConfirmationRejected,

        /** Network or server trouble: nothing is assumed deleted. */
        Retry,
    }

    sealed interface DeleteState {
        data object Idle : DeleteState
        data object Deleting : DeleteState
        data class Failed(val failure: DeleteFailure) : DeleteState
    }

    sealed interface RevokeState {
        data object Idle : RevokeState
        data object Revoking : RevokeState

        /** The last revocation went through: "Consentimiento revocado". */
        data object Revoked : RevokeState
        data class Failed(val failure: Failure) : RevokeState
    }

    enum class ExportFailure { Connection, Generic }

    sealed interface ExportState {
        data object Idle : ExportState

        /** "Preparando el archivo…": downloading and saving. */
        data object Exporting : ExportState
        data class Failed(val failure: ExportFailure) : ExportState
    }

    enum class LinkFailure { Connection, Generic }

    sealed interface LinkState {
        data object Idle : LinkState
        data object Linking : LinkState

        /** The last link went through: "Cuenta vinculada". */
        data object Linked : LinkState
        data class Failed(val failure: LinkFailure) : LinkState
    }

    /** Which account sections Perfil draws; it depends on the kind of account, not on what loaded. */
    data class AccountSections(
        /** "Respalda tus datos": an anonymous account that can be linked with at least one provider. */
        val link: Boolean,
        /** "Datos de este dispositivo": an ordinary session while an anonymous one is parked (ADR-014). */
        val merge: Boolean,
        /** Signing out of an anonymous account would lose its data (the token is the only key). */
        val signOut: Boolean,
    ) {
        companion object {
            fun of(isAnonymous: Boolean, hasParkedAnonymousSession: Boolean, googleLinkAvailable: Boolean) = AccountSections(
                link = isAnonymous && googleLinkAvailable,
                merge = !isAnonymous && hasParkedAnonymousSession,
                signOut = !isAnonymous,
            )
        }

        /** "Cerrar sesión en todos los dispositivos" is offered with "Cerrar sesión": an anonymous account has none to close. */
        val signOutEverywhere: Boolean get() = signOut
    }

    data class State(
        val load: LoadState = LoadState.Loading,
        val email: String? = null,
        /** The text field; the person edits it freely. */
        val nombre: String = "",
        /** The name as the server has it, to know whether there is anything to save. */
        val savedNombre: String = "",
        val save: SaveState = SaveState.Idle,
        val isSigningOut: Boolean = false,
        val isConfirmingSignOutEverywhere: Boolean = false,
        val isSigningOutEverywhere: Boolean = false,
        /** The text of the last failed "Cerrar sesión en todos los dispositivos"; `null` when there is none. */
        val signOutEverywhereError: String? = null,
        val deleteConfirmation: String = "",
        val delete: DeleteState = DeleteState.Idle,
        /** Whether the `cartolas` consent is in force; `null` while unknown (loading, or its request failed). */
        val cartolasConsent: Boolean? = null,
        val isConfirmingRevocation: Boolean = false,
        val revoke: RevokeState = RevokeState.Idle,
        /** `null` while the plan is unknown (loading, or its request failed): the section is not shown. */
        val plan: PlanCuenta? = null,
        /** The server offers Google to mobile clients and the build can ask for a token. */
        val googleLinkAvailable: Boolean = false,
        val link: LinkState = LinkState.Idle,
        val export: ExportState = ExportState.Idle,
        /** "Esa cuenta ya existe": the identity already owns an account; nothing was sent yet. */
        val isConfirmingExistingAccount: Boolean = false,
    ) {
        val canLink: Boolean get() = googleLinkAvailable && link != LinkState.Linking && !isBusyWithSession

        val canExport: Boolean get() = export != ExportState.Exporting && !isBusyWithSession

        val canRevoke: Boolean get() = cartolasConsent == true && revoke != RevokeState.Revoking && !isBusyWithSession

        val hasNameChanges: Boolean get() = normalized(nombre) != normalized(savedNombre)

        val canSave: Boolean get() = load == LoadState.Loaded && hasNameChanges && save != SaveState.Saving && !isBusyWithSession

        val canDelete: Boolean
            get() = deleteConfirmation == CONFIRMATION_WORD && delete != DeleteState.Deleting && !isSigningOut

        /** Signing out or deleting: the rest of the screen is locked. */
        val isBusyWithSession: Boolean get() = isSigningOut || isSigningOutEverywhere || delete == DeleteState.Deleting
    }

    private val _state = MutableStateFlow(State())
    val state: StateFlow<State> = _state

    /** The session's own state, for the sections that depend on the kind of account. */
    val isAnonymous: StateFlow<Boolean> get() = session.isAnonymous
    val hasParkedAnonymousSession: StateFlow<Boolean> get() = session.hasParkedAnonymousSession
    val mergeState: StateFlow<SessionController.MergeState> get() = session.mergeState

    /** The Google token the server answered `CUENTA_YA_EXISTE` to, kept while the person decides. */
    private var pendingIdToken: String? = null

    /**
     * An attempt ended without an answer (timeout, 5xx): the server may have deleted everything
     * anyway. Kept even if the dialog is closed and reopened, until a definite answer (4xx,
     * rejected word or key) shows the account exists.
     */
    private var deletionMayHaveHappened = false

    fun onNombreChange(value: String) = _state.update {
        // Typing after a save drops the "Perfil guardado" confirmation; a pending failure stays until the next save.
        it.copy(nombre = value, save = if (it.save == SaveState.Saved) SaveState.Idle else it.save)
    }

    fun onDeleteConfirmationChange(value: String) = _state.update { it.copy(deleteConfirmation = value) }

    // --- load

    /**
     * Opening the screen, "Reintentar", and every time the tab comes back. Once loaded it refreshes
     * quietly: no loading flash, a failure keeps what is on screen, an unsaved draft is never
     * overwritten, and nothing runs while a save is in flight.
     */
    suspend fun load() {
        if (_state.value.save == SaveState.Saving) return
        loadUser()
        refreshConsent()
        refreshPlan()
        refreshLinkProviders()
    }

    private suspend fun loadUser() {
        val isRefresh = _state.value.load == LoadState.Loaded
        if (!isRefresh) _state.update { it.copy(load = LoadState.Loading) }
        try {
            val user = api.currentUser()
            // A save may have started while this request was out: its answer wins.
            if (_state.value.save == SaveState.Saving) return
            _state.update {
                if (isRefresh && it.hasNameChanges) {
                    it.copy(savedNombre = user.nombre, email = displayEmail(user.email))
                } else {
                    it.apply(user).copy(load = LoadState.Loaded)
                }
            }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (e: Exception) {
            val failure = failure(e)
            if (!isRefresh && failure != null) _state.update { it.copy(load = LoadState.Failed(failure)) }
        }
    }

    // --- name

    suspend fun save() {
        if (!_state.value.canSave) return
        _state.update { it.copy(save = SaveState.Saving) }
        try {
            // The answer replaces the local copy, including the name as the server normalised it.
            val user = api.updateNombre(normalized(_state.value.nombre))
            _state.update { it.apply(user).copy(save = SaveState.Saved) }
        } catch (cancelled: CancellationException) {
            _state.update { it.copy(save = SaveState.Idle) }
            throw cancelled
        } catch (e: Exception) {
            // What was typed stays in the field for another try.
            val next = when {
                e is InvalidNameException -> SaveState.Failed(SaveFailure.InvalidName)
                // A 401 (the relay signs out) has no message of its own.
                else -> when (failure(e)) {
                    Failure.Connection -> SaveState.Failed(SaveFailure.Connection)
                    Failure.Server -> SaveState.Failed(SaveFailure.Server)
                    null -> SaveState.Idle
                }
            }
            _state.update { it.copy(save = next) }
        }
    }

    // --- plan (PLA-04)

    /** Refreshed with Perfil; a failure keeps what was known and never blocks the rest of the screen. */
    private suspend fun refreshPlan() {
        val plan = try {
            api.plan()
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            return
        }
        _state.update { it.copy(plan = plan) }
    }

    // --- statement consent (PRI-06)

    /** Refreshed with Perfil; a failure hides the section and never blocks the rest of the screen. */
    private suspend fun refreshConsent() {
        if (_state.value.revoke == RevokeState.Revoking) return
        val inForce = try {
            api.consentimientos().cartolasVigente
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (e: Exception) {
            null
        }
        // A revocation may have started while this request was out: its answer wins.
        if (_state.value.revoke == RevokeState.Revoking) return
        _state.update { it.copy(cartolasConsent = inForce, revoke = RevokeState.Idle) }
    }

    /** "Revocar consentimiento": opens the confirmation; nothing is sent yet. */
    fun askRevokeConsent() {
        if (_state.value.canRevoke) _state.update { it.copy(isConfirmingRevocation = true) }
    }

    /** "Cancelar" or a dismissed confirmation. */
    fun cancelRevokeConsent() = _state.update { it.copy(isConfirmingRevocation = false) }

    /** "Revocar" in the confirmation. A second tap while the request is out does nothing. */
    suspend fun revokeConsent() {
        if (!_state.value.canRevoke) {
            cancelRevokeConsent()
            return
        }
        _state.update { it.copy(isConfirmingRevocation = false, revoke = RevokeState.Revoking) }
        try {
            api.revocarConsentimientoCartolas()
            _state.update { it.copy(cartolasConsent = false, revoke = RevokeState.Revoked) }
        } catch (cancelled: CancellationException) {
            _state.update { it.copy(revoke = RevokeState.Idle) }
            throw cancelled
        } catch (e: Exception) {
            // The consent stays in force; a 401 (the relay signs out) has no message of its own.
            val next = failure(e)?.let { RevokeState.Failed(it) } ?: RevokeState.Idle
            _state.update { it.copy(revoke = next) }
        }
    }

    // --- link (ADR-013)

    /** Only an anonymous account links; a failure keeps what was known so the section does not flicker. */
    private suspend fun refreshLinkProviders() {
        if (!session.isAnonymous.value) return
        val available = try {
            api.capabilities().googleLoginEnabled && googleConfigured
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            return
        }
        _state.update { it.copy(googleLinkAvailable = available) }
    }

    /** "Vincular con Google". One attempt at a time; closing Google's sheet is not an error. */
    suspend fun linkWithGoogle(launcher: GoogleSignInLauncher) {
        if (!session.isAnonymous.value || !_state.value.canLink) return
        _state.update { it.copy(link = LinkState.Linking) }
        val result = try {
            launcher.requestIdToken()
        } catch (cancelled: CancellationException) {
            _state.update { it.copy(link = LinkState.Idle) }
            throw cancelled
        }
        when (result) {
            GoogleSignInResult.Cancelled -> _state.update { it.copy(link = LinkState.Idle) }
            GoogleSignInResult.Failed -> _state.update { it.copy(link = LinkState.Failed(LinkFailure.Generic)) }
            // Once the token goes out the server may link and revoke the anonymous session: the
            // answer must be stored even if the screen that asked goes away meanwhile.
            is GoogleSignInResult.Success -> withContext(NonCancellable) { link(result.idToken) }
        }
    }

    private suspend fun link(idToken: String) {
        try {
            // The server revoked the anonymous token: the returned session replaces it.
            session.signIn(api.linkWithGoogle(idToken))
            _state.update { it.copy(link = LinkState.Linked) }
        } catch (_: AccountAlreadyExistsException) {
            pendingIdToken = idToken
            _state.update { it.copy(link = LinkState.Idle, isConfirmingExistingAccount = true) }
            return
        } catch (e: Exception) {
            failLink(e)
            return
        }
        // The identity brought a name and maybe an email.
        loadUser()
    }

    /** "Cancelar" in "Esa cuenta ya existe": nothing is sent and the anonymous account stays. */
    fun cancelExistingAccount() {
        pendingIdToken = null
        _state.update { it.copy(isConfirmingExistingAccount = false) }
    }

    /**
     * "Entrar y unir datos": parks the anonymous session in its own slot first, then signs in with
     * the same credential through the ordinary token route, and merges. The explicit action covers
     * the merge; if the merge fails the person stays in the account and the parked session is kept
     * for "Unir a mi cuenta".
     */
    suspend fun enterExistingAccount() {
        val idToken = pendingIdToken
        pendingIdToken = null
        _state.update { it.copy(isConfirmingExistingAccount = false) }
        if (idToken == null || !session.isAnonymous.value || _state.value.link == LinkState.Linking) return
        _state.update { it.copy(link = LinkState.Linking) }
        try {
            // If this fails the app must not sign in: the anonymous data would be unreachable.
            session.parkAnonymousSession()
            // A different account: the screens are rebuilt for its user id.
            session.switchAccount(api.signInWithGoogle(idToken))
            _state.update { it.copy(link = LinkState.Idle) }
        } catch (e: Exception) {
            failLink(e)
            return
        }
        session.mergeParkedAnonymousSession()
    }

    private suspend fun failLink(error: Exception) {
        val next = when (error) {
            // A 401 is left to the single relay; a cancellation just ends the attempt.
            is CancellationException, is SessionExpiredException -> LinkState.Idle
            is IOException -> LinkState.Failed(LinkFailure.Connection)
            else -> LinkState.Failed(LinkFailure.Generic)
        }
        _state.update { it.copy(link = next) }
        if (error is CancellationException) throw error
        // Switched off on the server: ask again so its button goes away.
        if (error is SignInUnavailableException) refreshLinkProviders()
    }

    // --- merge (ADR-014)

    /** "Unir a mi cuenta": the person's explicit action. A second tap while one request is out does nothing. */
    suspend fun mergeParkedData() {
        if (session.isAnonymous.value || !session.hasParkedAnonymousSession.value) return
        session.mergeParkedAnonymousSession()
    }

    // --- session

    suspend fun signOut() {
        if (_state.value.isSigningOut) return
        _state.update { it.copy(isSigningOut = true) }
        try {
            session.signOutRemotely()
        } finally {
            // The ViewModel outlives the session (same user can sign in again, or a cancelled
            // sign-out leaves the screen up): the lock must not.
            _state.update { it.copy(isSigningOut = false) }
        }
    }

    /** "Cerrar sesión en todos los dispositivos": opens the confirmation; nothing is sent yet. */
    fun askSignOutEverywhere() {
        if (session.isAnonymous.value || _state.value.isBusyWithSession) return
        _state.update { it.copy(isConfirmingSignOutEverywhere = true, signOutEverywhereError = null) }
    }

    /** "Cancelar" or a dismissed confirmation. */
    fun cancelSignOutEverywhere() = _state.update { it.copy(isConfirmingSignOutEverywhere = false) }

    /**
     * "Cerrar sesión en todos" in the confirmation. Not best effort, unlike [signOut]: the person
     * signs out locally only once the server revoked every session; any failure keeps the session.
     */
    suspend fun signOutEverywhere() {
        if (session.isAnonymous.value || _state.value.isBusyWithSession) return
        _state.update { it.copy(isConfirmingSignOutEverywhere = false, isSigningOutEverywhere = true, signOutEverywhereError = null) }
        try {
            api.signOutEverywhere()
            session.signOut()
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (e: Exception) {
            // A 401 (the relay signs out) has no message of its own.
            val message = if (e is SessionExpiredException) null else PerfilMessages.SIGN_OUT_EVERYWHERE_FAILED
            _state.update { it.copy(signOutEverywhereError = message) }
        } finally {
            // The ViewModel outlives the session: the lock must not.
            _state.update { it.copy(isSigningOutEverywhere = false) }
        }
    }

    /** Only a typed `ELIMINAR` reaches the API; a second tap while one request is out does nothing. */
    suspend fun deleteAccount() {
        val confirmation = _state.value.deleteConfirmation
        if (!_state.value.canDelete) return
        _state.update { it.copy(delete = DeleteState.Deleting) }
        try {
            api.deleteAccount(confirmation)
            session.accountDeleted()
        } catch (cancelled: CancellationException) {
            // Cancelled, not answered: claims nothing about the account.
            _state.update { it.copy(delete = DeleteState.Idle) }
            throw cancelled
        } catch (e: ConfirmationRejectedException) {
            // The server answered and the account exists: no earlier lost attempt matters anymore.
            deletionMayHaveHappened = false
            _state.update { it.copy(delete = DeleteState.Failed(DeleteFailure.ConfirmationRejected)) }
        } catch (e: Exception) {
            when (failure(e)) {
                null -> if (e is SessionExpiredException && deletionMayHaveHappened) {
                    // After a successful deletion the session no longer exists, so this 401 is the
                    // proof that the lost attempt did go through. Say so instead of signing out silently.
                    session.accountDeleted()
                } else {
                    // Any other 401 is left to the single relay and claims nothing about the account.
                    _state.update { it.copy(delete = DeleteState.Idle) }
                }
                Failure.Connection, Failure.Server -> {
                    when {
                        outcomeUnknown(e) -> deletionMayHaveHappened = true
                        // A 4xx or a rejected key: the server answered and did not delete.
                        answeredWithoutDeleting(e) -> deletionMayHaveHappened = false
                    }
                    _state.update { it.copy(delete = DeleteState.Failed(DeleteFailure.Retry)) }
                }
            }
        }
    }

    /** The confirmation dialog was dismissed: forget the word and the error. */
    fun resetDeletion() {
        if (_state.value.delete == DeleteState.Deleting) return
        _state.update { it.copy(deleteConfirmation = "", delete = DeleteState.Idle) }
    }

    // --- export (PRI-04)

    /**
     * "Exportar mis datos": downloads the CSV and hands it, untouched, to [delivery]. A second tap
     * while one export is out does nothing. A 401 has no message: the relay already signs out.
     */
    suspend fun exportData(delivery: ExportDelivery) {
        if (!_state.value.canExport) return
        _state.update { it.copy(export = ExportState.Exporting) }
        try {
            delivery.clearPrevious()
            val bytes = api.exportarMovimientos()
            delivery.deliver(exportFileName(), bytes)
            _state.update { it.copy(export = ExportState.Idle) }
        } catch (cancelled: CancellationException) {
            _state.update { it.copy(export = ExportState.Idle) }
            throw cancelled
        } catch (e: Exception) {
            val next = when {
                e is SessionExpiredException -> ExportState.Idle
                e is IOException -> ExportState.Failed(ExportFailure.Connection)
                else -> ExportState.Failed(ExportFailure.Generic)
            }
            _state.update { it.copy(export = next) }
        }
    }

    private fun exportFileName() = "mirach-movimientos-${LocalDate.now(clock.withZone(ZoneOffset.UTC))}.csv"

    // --- internals

    private fun State.apply(user: CurrentUser) = copy(nombre = user.nombre, savedNombre = user.nombre, email = displayEmail(user.email))

    /** An anonymous account answers an empty email (ADR-013): no "Correo" row for it. */
    private fun displayEmail(email: String?) = email?.takeIf { it.isNotBlank() }

    /** No answer (offline, timeout) or a 5xx: the server may have deleted everything anyway. */
    private fun outcomeUnknown(error: Exception) =
        error is IOException || (error is ApiException && error.status >= 500)

    private fun answeredWithoutDeleting(error: Exception) =
        (error is ApiException && error.status in 400..499) || error is ApiKeyRejectedException

    /** `null` for what needs no message here: an expired session, because the relay already signs out. */
    private fun failure(error: Exception): Failure? = when (error) {
        is SessionExpiredException -> null
        is IOException -> Failure.Connection
        else -> Failure.Server
    }

    companion object {
        /** The word the person types to confirm; the same text goes to the API. */
        const val CONFIRMATION_WORD = "ELIMINAR"

        /**
         * One line: surrounding whitespace dropped, any run of spaces or newlines inside it
         * collapsed to one space. What the person typed and what is sent differ only by this.
         */
        fun normalized(name: String): String =
            name.split(Regex("[\\s\\u00A0]+")).filter(String::isNotEmpty).joinToString(" ")
    }
}
