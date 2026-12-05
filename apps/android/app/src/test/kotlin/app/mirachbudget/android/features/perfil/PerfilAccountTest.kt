package app.mirachbudget.android.features.perfil

import app.mirachbudget.android.core.networking.AccountAlreadyExistsException
import app.mirachbudget.android.core.networking.ApiException
import app.mirachbudget.android.core.networking.AuthCapabilities
import app.mirachbudget.android.core.networking.CurrentUser
import app.mirachbudget.android.core.networking.InvalidCredentialsException
import app.mirachbudget.android.core.networking.MergeOriginInvalidException
import app.mirachbudget.android.core.networking.SessionExpiredException
import app.mirachbudget.android.core.networking.SignInUnavailableException
import app.mirachbudget.android.core.session.Session
import app.mirachbudget.android.core.session.SessionController
import app.mirachbudget.android.core.session.SessionController.MergeState
import app.mirachbudget.android.core.session.SessionController.Phase
import app.mirachbudget.android.features.perfil.PerfilViewModel.AccountSections
import app.mirachbudget.android.features.perfil.PerfilViewModel.LinkFailure
import app.mirachbudget.android.features.perfil.PerfilViewModel.LinkState
import app.mirachbudget.android.features.signin.GoogleSignInLauncher
import app.mirachbudget.android.features.signin.GoogleSignInResult
import app.mirachbudget.android.testing.FakeMirachApi
import app.mirachbudget.android.testing.InMemorySessionStore
import java.io.IOException
import java.time.Instant
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Perfil for an anonymous account: linking it (ADR-013) and merging its parked data (ADR-014). */
class PerfilAccountTest {
    private val anonymous = Session("tok-anon", "u-anon", Instant.parse("2027-12-01T00:00:00Z"), isAnonymous = true)
    private val ordinary = Session("tok-1", "u-1", Instant.parse("2026-12-12T00:00:00Z"))
    private val api = FakeMirachApi().apply {
        onCurrentUser = { CurrentUser("u-anon", "", null) }
        onCapabilities = { AuthCapabilities(googleLoginEnabled = true, passwordLoginEnabled = false) }
    }
    private val store = InMemorySessionStore(anonymous)
    private val session = SessionController(api, store)
    private var ended = 0

    private class FakeLauncher(private val result: GoogleSignInResult) : GoogleSignInLauncher {
        var calls = 0
        override suspend fun requestIdToken(): GoogleSignInResult {
            calls++
            return result
        }
    }

    private val google = FakeLauncher(GoogleSignInResult.Success("id-1"))

    private suspend fun loaded(googleConfigured: Boolean = true): PerfilViewModel {
        session.start()
        session.onSessionEnded = { ended++ }
        return PerfilViewModel(api, session, googleConfigured).also { it.load() }
    }

    // --- what the screen offers

    @Test
    fun anAnonymousAccountIsOfferedTheLinkAndNeverSignOut() {
        assertEquals(
            AccountSections(link = true, merge = false, signOut = false),
            AccountSections.of(isAnonymous = true, hasParkedAnonymousSession = false, googleLinkAvailable = true),
        )
    }

    @Test
    fun withoutGoogleAnAnonymousAccountHasNoLinkAndStillNoSignOut() {
        assertEquals(
            AccountSections(link = false, merge = false, signOut = false),
            AccountSections.of(isAnonymous = true, hasParkedAnonymousSession = false, googleLinkAvailable = false),
        )
    }

    @Test
    fun anOrdinaryAccountKeepsSignOutAndHasNoLink() {
        assertEquals(
            AccountSections(link = false, merge = false, signOut = true),
            AccountSections.of(isAnonymous = false, hasParkedAnonymousSession = false, googleLinkAvailable = true),
        )
    }

    @Test
    fun theMergeIsOfferedOnlyToAnOrdinaryAccountWithParkedData() {
        assertTrue(AccountSections.of(isAnonymous = false, hasParkedAnonymousSession = true, googleLinkAvailable = false).merge)
        assertFalse(AccountSections.of(isAnonymous = true, hasParkedAnonymousSession = true, googleLinkAvailable = true).merge)
    }

    @Test
    fun anAccountWithoutAnEmailShowsNoEmailRow() = runTest {
        api.onCurrentUser = { CurrentUser("u-anon", "Usuario", "") }

        val vm = loaded()

        assertEquals("Usuario", vm.state.value.nombre)
        assertNull(vm.state.value.email)
    }

    // --- which providers can link

    @Test
    fun loadingAsksWhichProvidersCanLinkOnlyForAnAnonymousAccount() = runTest {
        val vm = loaded()
        assertTrue(vm.state.value.googleLinkAvailable)
        assertEquals(1, api.capabilitiesCalls)

        val ordinaryApi = FakeMirachApi().apply { onCurrentUser = { CurrentUser("u-1", "Ana", "ana@example.com") } }
        val ordinarySession = SessionController(ordinaryApi, InMemorySessionStore(ordinary)).also { it.start() }
        val other = PerfilViewModel(ordinaryApi, ordinarySession, googleConfigured = true).also { it.load() }

        assertFalse(other.state.value.googleLinkAvailable)
        assertEquals(0, ordinaryApi.capabilitiesCalls)
    }

    @Test
    fun googleLinksOnlyWhenTheServerOffersItAndTheBuildHasAClientId() = runTest {
        assertFalse(loaded(googleConfigured = false).state.value.googleLinkAvailable)

        api.onCapabilities = { AuthCapabilities(googleLoginEnabled = false, passwordLoginEnabled = true) }
        assertFalse(loaded(googleConfigured = true).state.value.googleLinkAvailable)
    }

    @Test
    fun aFailedRefreshOfTheProvidersKeepsWhatWasKnown() = runTest {
        val vm = loaded()
        api.onCapabilities = { throw IOException("offline") }

        vm.load()

        assertTrue(vm.state.value.googleLinkAvailable)
    }

    // --- link

    @Test
    fun linkingReplacesTheAnonymousSessionAndReadsTheProfileAgain() = runTest {
        val vm = loaded()
        api.onLinkGoogle = { ordinary.copy(userId = "u-anon") }
        api.onCurrentUser = { CurrentUser("u-anon", "Ana", "ana@example.com") }

        vm.linkWithGoogle(google)

        assertEquals(listOf("id-1"), api.linkGoogleTokens)
        assertEquals(ordinary.copy(userId = "u-anon"), store.load())
        assertFalse(session.isAnonymous.value)
        assertEquals(Phase.SignedIn("u-anon"), session.phase.value)
        assertEquals(LinkState.Linked, vm.state.value.link)
        assertEquals("Ana", vm.state.value.nombre)
        assertEquals("ana@example.com", vm.state.value.email)
        assertEquals(0, ended)
    }

    @Test
    fun leavingTheScreenWhileTheServerLinksStillStoresTheSessionThatReplacesTheRevokedOne() = runTest {
        val vm = loaded()
        val answer = CompletableDeferred<Unit>()
        api.onLinkGoogle = {
            answer.await()
            ordinary.copy(userId = "u-anon")
        }
        val attempt = launch { vm.linkWithGoogle(google) }
        runCurrent()

        attempt.cancel()
        answer.complete(Unit)
        attempt.join()

        assertEquals(ordinary.copy(userId = "u-anon"), store.load())
        assertFalse(session.isAnonymous.value)
        assertEquals(LinkState.Linked, vm.state.value.link)
    }

    @Test
    fun closingGooglesSheetIsNotAnError() = runTest {
        val vm = loaded()

        vm.linkWithGoogle(FakeLauncher(GoogleSignInResult.Cancelled))

        assertEquals(LinkState.Idle, vm.state.value.link)
        assertEquals(emptyList<String>(), api.linkGoogleTokens)
    }

    @Test
    fun aFailureInGooglesSheetShowsTheGenericMessageAndSendsNothing() = runTest {
        val vm = loaded()

        vm.linkWithGoogle(FakeLauncher(GoogleSignInResult.Failed))

        assertEquals(LinkState.Failed(LinkFailure.Generic), vm.state.value.link)
        assertEquals(emptyList<String>(), api.linkGoogleTokens)
    }

    @Test
    fun aTokenTheServerRejectsWith400KeepsTheAnonymousSession() = runTest {
        val vm = loaded()
        api.onLinkGoogle = { throw ApiException(400) }

        vm.linkWithGoogle(google)

        assertEquals(LinkState.Failed(LinkFailure.Generic), vm.state.value.link)
        assertEquals(anonymous, store.load())
        assertTrue(session.isAnonymous.value)
        assertEquals(Phase.SignedIn("u-anon"), session.phase.value)
    }

    @Test
    fun aConnectionFailureWhileLinkingHasItsOwnMessageAndKeepsTheSession() = runTest {
        val vm = loaded()
        api.onLinkGoogle = { throw IOException("offline") }

        vm.linkWithGoogle(google)

        assertEquals(LinkState.Failed(LinkFailure.Connection), vm.state.value.link)
        assertEquals(anonymous, store.load())
    }

    @Test
    fun anExpiredSessionWhileLinkingSaysNothingHere() = runTest {
        val vm = loaded()
        api.onLinkGoogle = { throw SessionExpiredException() }

        vm.linkWithGoogle(google)

        assertEquals(LinkState.Idle, vm.state.value.link)
    }

    @Test
    fun googleSwitchedOffWhileLinkingAsksTheProvidersAgainSoTheButtonGoesAway() = runTest {
        val vm = loaded()
        api.onLinkGoogle = { throw SignInUnavailableException() }
        api.onCapabilities = { AuthCapabilities(googleLoginEnabled = false, passwordLoginEnabled = false) }

        vm.linkWithGoogle(google)

        assertEquals(LinkState.Failed(LinkFailure.Generic), vm.state.value.link)
        assertFalse(vm.state.value.googleLinkAvailable)
    }

    @Test
    fun aLinkedSessionThatCannotBeSavedIsAFailure() = runTest {
        val vm = loaded()
        api.onLinkGoogle = { ordinary }
        store.failOnSave = true

        vm.linkWithGoogle(google)

        assertEquals(LinkState.Failed(LinkFailure.Generic), vm.state.value.link)
    }

    @Test
    fun linkingIsIgnoredWhenGoogleIsNotOfferedOrTheAccountIsNotAnonymous() = runTest {
        val unavailable = loaded(googleConfigured = false)
        unavailable.linkWithGoogle(google)

        val vm = loaded()
        session.signIn(ordinary)
        vm.linkWithGoogle(google)

        assertEquals(0, google.calls)
        assertEquals(emptyList<String>(), api.linkGoogleTokens)
    }

    // --- the identity already has an account

    private suspend fun conflicted(): PerfilViewModel {
        val vm = loaded()
        api.onLinkGoogle = { throw AccountAlreadyExistsException() }
        vm.linkWithGoogle(google)
        return vm
    }

    @Test
    fun anIdentityThatAlreadyHasAnAccountAsksBeforeDoingAnything() = runTest {
        val vm = conflicted()

        assertTrue(vm.state.value.isConfirmingExistingAccount)
        assertEquals(LinkState.Idle, vm.state.value.link)
        assertEquals(anonymous, store.load())
        assertNull(store.loadAnonymousBackup())
        assertEquals(emptyList<String>(), api.googleTokens)
    }

    @Test
    fun cancellingSendsNothingAndKeepsTheAnonymousAccount() = runTest {
        val vm = conflicted()

        vm.cancelExistingAccount()
        vm.enterExistingAccount()

        assertFalse(vm.state.value.isConfirmingExistingAccount)
        assertEquals(emptyList<String>(), api.googleTokens)
        assertEquals(anonymous, store.load())
        assertNull(store.loadAnonymousBackup())
        assertTrue(session.isAnonymous.value)
    }

    @Test
    fun enteringParksTheAnonymousSessionSignsInWithTheSameCredentialAndMerges() = runTest {
        val vm = conflicted()
        api.onGoogle = { ordinary }
        api.onMerge = {}

        vm.enterExistingAccount()

        assertFalse(vm.state.value.isConfirmingExistingAccount)
        assertEquals(listOf("id-1"), api.googleTokens)
        assertEquals(ordinary, store.load())
        assertEquals(Phase.SignedIn("u-1"), session.phase.value)
        assertFalse(session.isAnonymous.value)
        assertEquals(1, ended)
        assertEquals(listOf("tok-anon"), api.mergeCalls)
        assertEquals(MergeState.Merged, session.mergeState.value)
        assertNull(store.loadAnonymousBackup())
        assertEquals(LinkState.Idle, vm.state.value.link)
    }

    @Test
    fun ifTheAnonymousSessionCannotBeParkedTheAppDoesNotSignIn() = runTest {
        val vm = conflicted()
        store.failOnSaveBackup = true

        vm.enterExistingAccount()

        assertEquals(LinkState.Failed(LinkFailure.Generic), vm.state.value.link)
        assertEquals(emptyList<String>(), api.googleTokens)
        assertEquals(anonymous, store.load())
        assertTrue(session.isAnonymous.value)
    }

    @Test
    fun aSignInThatFailsAfterParkingLeavesThePersonInTheAnonymousAccount() = runTest {
        val vm = conflicted()
        api.onGoogle = { throw InvalidCredentialsException() }

        vm.enterExistingAccount()

        assertEquals(LinkState.Failed(LinkFailure.Generic), vm.state.value.link)
        assertEquals(anonymous, store.load())
        assertEquals(Phase.SignedIn("u-anon"), session.phase.value)
        assertEquals(emptyList<String>(), api.mergeCalls)
        assertEquals(0, ended)
    }

    @Test
    fun aMergeThatFailsAfterEnteringKeepsThePersonInTheAccountAndTheParkedData() = runTest {
        val vm = conflicted()
        api.onGoogle = { ordinary }
        api.onMerge = { throw IOException("offline") }

        vm.enterExistingAccount()

        assertEquals(Phase.SignedIn("u-1"), session.phase.value)
        assertEquals(anonymous, store.loadAnonymousBackup())
        assertEquals(MergeState.Failed, session.mergeState.value)
        assertEquals(LinkState.Idle, vm.state.value.link)
    }

    // --- merge the parked data (ADR-014)

    private suspend fun ordinaryWithParked(): PerfilViewModel {
        val vm = conflicted()
        api.onGoogle = { ordinary }
        api.onMerge = { throw IOException("offline") }
        vm.enterExistingAccount()
        return PerfilViewModel(api, session, googleConfigured = true)
    }

    @Test
    fun unirAMiCuentaSendsTheParkedTokenOnlyWhenThePersonAsks() = runTest {
        val vm = ordinaryWithParked()
        api.mergeCalls.clear()
        api.onMerge = {}
        vm.load()
        assertEquals(emptyList<String>(), api.mergeCalls)

        vm.mergeParkedData()

        assertEquals(listOf("tok-anon"), api.mergeCalls)
        assertEquals(MergeState.Merged, session.mergeState.value)
        assertFalse(session.hasParkedAnonymousSession.value)
    }

    @Test
    fun parkedDataTheServerNoLongerKnowsIsDroppedWithItsOwnMessage() = runTest {
        val vm = ordinaryWithParked()
        api.onMerge = { throw MergeOriginInvalidException() }

        vm.mergeParkedData()

        assertEquals(MergeState.Unavailable, session.mergeState.value)
        assertFalse(session.hasParkedAnonymousSession.value)
        assertEquals("Esos datos ya no están disponibles.", PerfilMessages.mergeFailure(session.mergeState.value))
    }

    @Test
    fun anAnonymousAccountNeverMerges() = runTest {
        val vm = loaded()
        store.saveAnonymousBackup(anonymous.copy(token = "tok-other"))

        vm.mergeParkedData()

        assertEquals(emptyList<String>(), api.mergeCalls)
    }

    // --- words

    @Test
    fun theWordsMatchTheIphoneApp() {
        assertEquals("No pudimos vincular la cuenta. Inténtalo de nuevo.", PerfilMessages.link(LinkFailure.Generic))
        assertEquals("Problema de conexión. Revisa tu conexión e inténtalo de nuevo.", PerfilMessages.link(LinkFailure.Connection))
        assertEquals(
            "No pudimos unir los datos de este dispositivo. Puedes intentarlo de nuevo desde Perfil.",
            PerfilMessages.mergeFailure(MergeState.Failed),
        )
        assertNull(PerfilMessages.mergeFailure(MergeState.Merged))
        assertNull(PerfilMessages.mergeFailure(MergeState.Idle))
        assertNull(PerfilMessages.mergeFailure(MergeState.Merging))
    }
}
