package app.mirachbudget.android.features.onboarding

import app.mirachbudget.android.core.networking.Periodo
import app.mirachbudget.android.features.onboarding.OnboardingGate.Phase
import app.mirachbudget.android.testing.FakeMirachApi
import app.mirachbudget.android.testing.InMemoryOnboardingSeenStore
import java.io.IOException
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class OnboardingGateTest {
    private val api = FakeMirachApi().apply {
        onIngresoDeclarado = { null }
        onPeriodos = { emptyList() }
    }

    private fun gate(store: InMemoryOnboardingSeenStore) = OnboardingGate(api, store)

    @Test
    fun anAccountSeenOnThisDeviceNeedsNoReading() = runTest {
        val gate = gate(InMemoryOnboardingSeenStore(setOf("u-1")))

        assertEquals(Phase.NotNeeded, gate.currentPhase("u-1"))
        gate.evaluate("u-1")

        assertEquals(Phase.NotNeeded, gate.currentPhase("u-1"))
        assertEquals(0, api.periodosCalls)
        assertEquals(0, api.ingresoDeclaradoCalls)
    }

    @Test
    fun anAccountCreatedHereAlwaysGetsItWithoutReading() = runTest {
        val store = InMemoryOnboardingSeenStore()
        val gate = gate(store)
        // Even if the server somehow answered data, the app knows the account is new.
        api.onPeriodos = { listOf(Periodo(2026, 9)) }

        gate.accountCreatedHere("anon-1")
        assertEquals(Phase.Needed, gate.currentPhase("anon-1"))
        gate.evaluate("anon-1")

        assertEquals(Phase.Needed, gate.phase("anon-1").first())
        assertEquals(0, api.periodosCalls)
        assertFalse(store.isSeen("anon-1"))
    }

    @Test
    fun anEmptyAccountNotSeenGetsIt() = runTest {
        val store = InMemoryOnboardingSeenStore(setOf("someone-else"))
        val gate = gate(store)

        assertEquals(Phase.Checking, gate.currentPhase("u-1"))
        gate.evaluate("u-1")

        assertEquals(Phase.Needed, gate.currentPhase("u-1"))
        assertFalse(store.isSeen("u-1"))
    }

    @Test
    fun anAccountWithMovementsSkipsItAndIsMarkedAsSeen() = runTest {
        val store = InMemoryOnboardingSeenStore()
        val gate = gate(store)
        api.onPeriodos = { listOf(Periodo(2026, 9)) }

        gate.evaluate("u-1")

        assertEquals(Phase.NotNeeded, gate.currentPhase("u-1"))
        assertTrue(store.isSeen("u-1"))
    }

    @Test
    fun anAccountWithADeclaredIncomeSkipsItAndIsMarkedAsSeen() = runTest {
        val store = InMemoryOnboardingSeenStore()
        val gate = gate(store)
        api.onIngresoDeclarado = { 1_200_000L }

        gate.evaluate("u-1")

        assertEquals(Phase.NotNeeded, gate.currentPhase("u-1"))
        assertTrue(store.isSeen("u-1"))
    }

    @Test
    fun aFailedReadingShowsTheAppAndMarksNothing() = runTest {
        val store = InMemoryOnboardingSeenStore()
        val gate = gate(store)
        api.onPeriodos = { throw IOException("offline") }

        gate.evaluate("u-1")

        assertEquals(Phase.NotNeeded, gate.currentPhase("u-1"))
        assertFalse(store.isSeen("u-1"))
    }

    @Test
    fun finishingMarksTheAccountAsSeenAndClosesIt() = runTest {
        val store = InMemoryOnboardingSeenStore()
        val gate = gate(store)
        gate.accountCreatedHere("anon-1")

        gate.finish("anon-1")

        assertEquals(Phase.NotNeeded, gate.phase("anon-1").first())
        assertTrue(store.isSeen("anon-1"))
        // Another account on the same device is decided on its own.
        assertEquals(Phase.Checking, gate.currentPhase("u-2"))
    }
}
