package app.mirachbudget.android.core.session

import app.mirachbudget.android.core.networking.ApiException
import app.mirachbudget.android.core.networking.ApiKeyRejectedException
import app.mirachbudget.android.core.networking.CurrentUser
import app.mirachbudget.android.core.networking.MergeOriginInvalidException
import app.mirachbudget.android.core.networking.SessionExpiredException
import app.mirachbudget.android.core.session.SessionController.MergeState
import app.mirachbudget.android.core.session.SessionController.Phase
import app.mirachbudget.android.testing.FakeMirachApi
import app.mirachbudget.android.testing.InMemorySessionStore
import java.io.IOException
import java.time.Instant
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class SessionControllerTest {
    private val session = Session("tok-1", "u-1", Instant.parse("2026-12-01T00:00:00Z"))
    private val api = FakeMirachApi()

    private fun controller(store: InMemorySessionStore) = SessionController(api, store)

    @Test
    fun startsValidating() {
        assertEquals(Phase.Validating, controller(InMemorySessionStore()).phase.value)
    }

    @Test
    fun withoutASavedSessionStartGoesToSignInWithoutCallingTheApi() = runTest {
        val controller = controller(InMemorySessionStore())

        controller.start()

        assertEquals(Phase.SignedOut, controller.phase.value)
        assertEquals(0, api.currentUserCalls)
    }

    @Test
    fun aValidSavedSessionSignsIn() = runTest {
        api.onCurrentUser = { CurrentUser("u-1", "Ana") }
        val controller = controller(InMemorySessionStore(session))

        controller.start()

        assertEquals(Phase.SignedIn("u-1"), controller.phase.value)
    }

    @Test
    fun aRejectedSessionIsClearedAndSignsOut() = runTest {
        api.onCurrentUser = { throw SessionExpiredException() }
        val store = InMemorySessionStore(session)
        val controller = controller(store)
        var ended = 0
        controller.onSessionEnded = { ended++ }

        controller.start()

        assertEquals(Phase.SignedOut, controller.phase.value)
        assertNull(store.load())
        assertEquals(1, ended)
    }

    @Test
    fun aNetworkErrorKeepsTheSessionAndOffersRetry() = runTest {
        api.onCurrentUser = { throw IOException("offline") }
        val store = InMemorySessionStore(session)
        val controller = controller(store)

        controller.start()

        assertEquals(Phase.ConnectionFailed, controller.phase.value)
        assertNotNull(store.load())
    }

    @Test
    fun aServerErrorKeepsTheSessionToo() = runTest {
        api.onCurrentUser = { throw ApiException(503) }
        val store = InMemorySessionStore(session)
        val controller = controller(store)

        controller.start()

        assertEquals(Phase.ConnectionFailed, controller.phase.value)
        assertNotNull(store.load())
    }

    @Test
    fun retryAfterAFailureValidatesAgain() = runTest {
        var offline = true
        api.onCurrentUser = { if (offline) throw IOException() else CurrentUser("u-1", "Ana") }
        val controller = controller(InMemorySessionStore(session))
        controller.start()
        offline = false

        controller.retry()

        assertEquals(Phase.SignedIn("u-1"), controller.phase.value)
    }

    @Test
    fun startingAgainAfterSignInDoesNotValidateAgain() = runTest {
        api.onCurrentUser = { CurrentUser("u-1", "Ana") }
        val controller = controller(InMemorySessionStore(session))
        controller.start()

        controller.start()

        assertEquals(Phase.SignedIn("u-1"), controller.phase.value)
        assertEquals(1, api.currentUserCalls)
    }

    @Test
    fun startingAgainWhileConnectionFailedDoesNotRevalidate() = runTest {
        api.onCurrentUser = { throw IOException() }
        val controller = controller(InMemorySessionStore(session))
        controller.start()

        controller.start()

        assertEquals(Phase.ConnectionFailed, controller.phase.value)
        assertEquals(1, api.currentUserCalls)
    }

    @Test
    fun retryOutsideConnectionFailedDoesNothing() = runTest {
        api.onCurrentUser = { CurrentUser("u-1", "Ana") }
        val controller = controller(InMemorySessionStore(session))
        controller.start()

        controller.retry()

        assertEquals(1, api.currentUserCalls)
    }

    @Test
    fun aStartCancelledMidValidationCanBeStartedAgain() = runTest {
        var cancel = true
        api.onCurrentUser = { if (cancel) throw CancellationException("rotated") else CurrentUser("u-1", "Ana") }
        val controller = controller(InMemorySessionStore(session))
        try {
            controller.start()
        } catch (_: CancellationException) {
        }
        cancel = false

        controller.start()

        assertEquals(Phase.SignedIn("u-1"), controller.phase.value)
    }

    @Test
    fun aRejectedApiKeyKeepsTheSessionAndIsMisconfigured() = runTest {
        api.onCurrentUser = { throw ApiKeyRejectedException() }
        val store = InMemorySessionStore(session)
        val controller = controller(store)

        controller.start()

        assertEquals(Phase.Misconfigured, controller.phase.value)
        assertNotNull(store.load())
    }

    @Test
    fun cancellationLeavesTheStateAsItWasAndPropagates() = runTest {
        api.onCurrentUser = { throw CancellationException("gone") }
        val controller = controller(InMemorySessionStore(session))

        var propagated = false
        try {
            controller.start()
        } catch (_: CancellationException) {
            propagated = true
        }

        assertTrue(propagated)
        assertEquals(Phase.Validating, controller.phase.value)
    }

    @Test
    fun signInSavesTheSessionAndOpensTheSignedInArea() {
        val store = InMemorySessionStore()
        val controller = controller(store)

        controller.signIn(session)

        assertEquals(session, store.load())
        assertEquals(Phase.SignedIn("u-1"), controller.phase.value)
    }

    @Test
    fun signInThatCannotBeStoredThrowsAndLeavesThePhaseUnchanged() {
        val store = InMemorySessionStore().apply { failOnSave = true }
        val controller = controller(store)
        controller.phase.value.let { assertEquals(Phase.Validating, it) }

        assertThrows(IllegalStateException::class.java) { controller.signIn(session) }

        assertEquals(Phase.Validating, controller.phase.value)
    }

    @Test
    fun signOutClearsTheStoreAndRunsTheHook() {
        val store = InMemorySessionStore(session)
        val controller = controller(store)
        var ended = 0
        controller.onSessionEnded = { ended++ }

        controller.signOut()

        assertNull(store.load())
        assertEquals(Phase.SignedOut, controller.phase.value)
        assertEquals(1, ended)
    }

    @Test
    fun signOutStillShowsSignedOutWhenTheStoreCannotClear() {
        val store = InMemorySessionStore(session).apply { failOnClear = true }
        val controller = controller(store)

        controller.signOut()

        assertEquals(Phase.SignedOut, controller.phase.value)
    }

    @Test
    fun anExpiryForTheCurrentTokenSignsOut() {
        val store = InMemorySessionStore(session)
        val controller = controller(store)
        controller.signIn(session)

        controller.sessionExpired("tok-1")

        assertEquals(Phase.SignedOut, controller.phase.value)
        assertNull(store.load())
    }

    @Test
    fun aLateExpiryForAnOlderTokenDoesNotEndTheNewSession() {
        val store = InMemorySessionStore(session)
        val controller = controller(store)
        controller.signIn(session.copy(token = "tok-2"))

        controller.sessionExpired("tok-1")

        assertEquals(Phase.SignedIn("u-1"), controller.phase.value)
        assertEquals("tok-2", store.load()?.token)
    }

    // --- anonymous account (ADR-013)

    private val anonymous = Session("tok-anon", "u-anon", Instant.parse("2027-12-01T00:00:00Z"), isAnonymous = true)

    @Test
    fun aStoredAnonymousSessionIsKnownAsAnonymousAfterStart() = runTest {
        api.onCurrentUser = { CurrentUser("u-anon", "") }
        val controller = controller(InMemorySessionStore(anonymous))

        controller.start()

        assertEquals(Phase.SignedIn("u-anon"), controller.phase.value)
        assertTrue(controller.isAnonymous.value)
    }

    @Test
    fun signingInSetsTheAnonymousFlagAndSigningOutDropsIt() {
        val controller = controller(InMemorySessionStore())

        controller.signIn(anonymous)
        assertTrue(controller.isAnonymous.value)

        controller.signIn(session)
        assertFalse(controller.isAnonymous.value)

        controller.signIn(anonymous)
        controller.signOut()
        assertFalse(controller.isAnonymous.value)
    }

    @Test
    fun aRejectedAnonymousSessionStillSignsOut() = runTest {
        api.onCurrentUser = { throw SessionExpiredException() }
        val store = InMemorySessionStore(anonymous)
        val controller = controller(store)

        controller.start()

        assertEquals(Phase.SignedOut, controller.phase.value)
        assertNull(store.load())
        assertFalse(controller.isAnonymous.value)
    }

    // --- parked anonymous session (ADR-013, ADR-014)

    @Test
    fun parkingKeepsTheAnonymousSessionInTheBackupSlot() {
        val store = InMemorySessionStore(anonymous)
        val controller = controller(store)
        controller.signIn(anonymous)
        assertFalse(controller.hasParkedAnonymousSession.value)

        controller.parkAnonymousSession()

        assertEquals(anonymous, store.loadAnonymousBackup())
        assertTrue(controller.hasParkedAnonymousSession.value)
    }

    @Test
    fun parkingAnOrdinarySessionDoesNothing() {
        val store = InMemorySessionStore(session)
        val controller = controller(store)
        controller.signIn(session)

        controller.parkAnonymousSession()

        assertNull(store.loadAnonymousBackup())
        assertFalse(controller.hasParkedAnonymousSession.value)
    }

    @Test
    fun aParkingTheStoreRefusesThrowsAndParksNothing() {
        val store = InMemorySessionStore(anonymous).apply { failOnSaveBackup = true }
        val controller = controller(store)
        controller.signIn(anonymous)

        assertThrows(IllegalStateException::class.java) { controller.parkAnonymousSession() }
        assertFalse(controller.hasParkedAnonymousSession.value)
    }

    @Test
    fun aParkedSessionFromAnEarlierLaunchIsKnownFromTheStart() {
        val controller = controller(InMemorySessionStore(session, anonymousBackup = anonymous))

        assertTrue(controller.hasParkedAnonymousSession.value)
    }

    @Test
    fun signingOutAndAnExpiryKeepTheParkedSession() {
        val store = InMemorySessionStore(session, anonymousBackup = anonymous)
        val controller = controller(store)
        controller.signIn(session)

        controller.sessionExpired("tok-1")

        assertEquals(Phase.SignedOut, controller.phase.value)
        assertEquals(anonymous, store.loadAnonymousBackup())
        assertTrue(controller.hasParkedAnonymousSession.value)
    }

    @Test
    fun switchingAccountReplacesTheSessionAndEndsThePreviousOne() {
        val store = InMemorySessionStore(anonymous)
        val controller = controller(store)
        controller.signIn(anonymous)
        var ended = 0
        controller.onSessionEnded = { ended++ }

        controller.switchAccount(session)

        assertEquals(Phase.SignedIn("u-1"), controller.phase.value)
        assertEquals(session, store.load())
        assertFalse(controller.isAnonymous.value)
        assertEquals(1, ended)
    }

    @Test
    fun aSwitchTheStoreRefusesThrowsAndKeepsThePreviousSession() {
        val store = InMemorySessionStore(anonymous)
        val controller = controller(store)
        controller.signIn(anonymous)
        var ended = 0
        controller.onSessionEnded = { ended++ }
        store.failOnSave = true

        assertThrows(IllegalStateException::class.java) { controller.switchAccount(session) }

        assertEquals(Phase.SignedIn("u-anon"), controller.phase.value)
        assertTrue(controller.isAnonymous.value)
        assertEquals(0, ended)
    }

    // --- merge (ADR-014)

    private fun signedInWithParked(store: InMemorySessionStore = InMemorySessionStore(session, anonymousBackup = anonymous)) =
        controller(store).also { it.signIn(session) }

    @Test
    fun mergingSendsTheParkedTokenClearsItAndBumpsTheRevision() = runTest {
        api.onMerge = {}
        val store = InMemorySessionStore(session, anonymousBackup = anonymous)
        val controller = signedInWithParked(store)

        controller.mergeParkedAnonymousSession()

        assertEquals(listOf("tok-anon"), api.mergeCalls)
        assertNull(store.loadAnonymousBackup())
        assertFalse(controller.hasParkedAnonymousSession.value)
        assertEquals(MergeState.Merged, controller.mergeState.value)
        assertEquals(1, controller.mergeRevision.value)
        assertEquals(session, store.load())
    }

    @Test
    fun anOriginTheServerNoLongerKnowsClearsTheParkedSession() = runTest {
        api.onMerge = { throw MergeOriginInvalidException() }
        val store = InMemorySessionStore(session, anonymousBackup = anonymous)
        val controller = signedInWithParked(store)

        controller.mergeParkedAnonymousSession()

        assertNull(store.loadAnonymousBackup())
        assertFalse(controller.hasParkedAnonymousSession.value)
        assertEquals(MergeState.Unavailable, controller.mergeState.value)
        assertEquals(0, controller.mergeRevision.value)
    }

    @Test
    fun aFailedMergeKeepsTheParkedSessionForAnotherTry() = runTest {
        api.onMerge = { throw IOException("offline") }
        val store = InMemorySessionStore(session, anonymousBackup = anonymous)
        val controller = signedInWithParked(store)

        controller.mergeParkedAnonymousSession()

        assertEquals(anonymous, store.loadAnonymousBackup())
        assertTrue(controller.hasParkedAnonymousSession.value)
        assertEquals(MergeState.Failed, controller.mergeState.value)
        assertEquals(0, controller.mergeRevision.value)
    }

    @Test
    fun anExpiredSessionDuringTheMergeSaysNothingAndKeepsTheParkedSession() = runTest {
        api.onMerge = { throw SessionExpiredException() }
        val store = InMemorySessionStore(session, anonymousBackup = anonymous)
        val controller = signedInWithParked(store)

        controller.mergeParkedAnonymousSession()

        assertEquals(anonymous, store.loadAnonymousBackup())
        assertEquals(MergeState.Idle, controller.mergeState.value)
    }

    @Test
    fun aCancelledMergeKeepsTheParkedSessionAndStaysCancelled() = runTest {
        api.onMerge = { throw CancellationException("gone") }
        val store = InMemorySessionStore(session, anonymousBackup = anonymous)
        val controller = signedInWithParked(store)

        var cancelled = false
        try {
            controller.mergeParkedAnonymousSession()
        } catch (_: CancellationException) {
            cancelled = true
        }

        assertTrue(cancelled)
        assertEquals(anonymous, store.loadAnonymousBackup())
        assertEquals(MergeState.Idle, controller.mergeState.value)
    }

    @Test
    fun anAnonymousSessionNeverMerges() = runTest {
        val store = InMemorySessionStore(anonymous, anonymousBackup = anonymous.copy(token = "tok-other"))
        val controller = controller(store)
        controller.signIn(anonymous)

        controller.mergeParkedAnonymousSession()

        assertEquals(emptyList<String>(), api.mergeCalls)
        assertEquals(MergeState.Idle, controller.mergeState.value)
    }

    @Test
    fun withoutAParkedSessionNothingIsSent() = runTest {
        val controller = controller(InMemorySessionStore(session)).also { it.signIn(session) }

        controller.mergeParkedAnonymousSession()

        assertEquals(emptyList<String>(), api.mergeCalls)
    }

    @Test
    fun aParkedSessionTheStoreCannotDeleteStaysOfferedAfterTheMerge() = runTest {
        api.onMerge = {}
        val store = InMemorySessionStore(session, anonymousBackup = anonymous).apply { failOnClearBackup = true }
        val controller = signedInWithParked(store)

        controller.mergeParkedAnonymousSession()

        assertEquals(MergeState.Merged, controller.mergeState.value)
        assertTrue(controller.hasParkedAnonymousSession.value)
    }

    @Test
    fun signingOutForgetsTheLastMergeOutcome() = runTest {
        api.onMerge = {}
        val controller = signedInWithParked()
        controller.mergeParkedAnonymousSession()

        controller.signOut()

        assertEquals(MergeState.Idle, controller.mergeState.value)
    }
}
