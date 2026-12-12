package app.mirachbudget.android.features.perfil

import app.mirachbudget.android.core.networking.ApiException
import app.mirachbudget.android.core.networking.CambioPresupuesto
import app.mirachbudget.android.core.networking.MetasPresupuesto
import app.mirachbudget.android.core.networking.PerfilPredefinido
import app.mirachbudget.android.core.networking.PresupuestoGuardado
import app.mirachbudget.android.core.networking.SessionExpiredException
import app.mirachbudget.android.features.perfil.PerfilViewModel.Failure
import app.mirachbudget.android.testing.FakeMirachApi
import java.io.IOException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class IngresoMensualViewModelTest {
    private val stored = PresupuestoGuardado(PerfilPredefinido.P50_30_20, MetasPresupuesto(5000, 3000, 2000), diaCorte = 1, ingresoDeclarado = 900_000L)
    private val api = FakeMirachApi().apply { onPresupuestoGuardado = { stored } }
    private var savedCalls = 0
    private val vm = IngresoMensualViewModel(api, onSaved = { savedCalls++ })
    private val state get() = vm.state.value

    @Test
    fun loadsTheDeclaredIncomeIntoTheField() = runTest {
        assertEquals(PresupuestoLoad.Loading, state.load)

        vm.load()

        assertEquals(PresupuestoLoad.Loaded, state.load)
        assertEquals("900000", state.digits)
        assertEquals(1, api.presupuestoGuardadoCalls)
    }

    @Test
    fun noDeclaredIncomeLoadsAnEmptyField() = runTest {
        api.onPresupuestoGuardado = { stored.copy(ingresoDeclarado = null) }

        vm.load()

        assertEquals("", state.digits)
        assertFalse(state.canSave)
    }

    @Test
    fun guardarIsDisabledWithoutChangesOrWithAnEmptyOrZeroAmount() = runTest {
        vm.load()
        assertFalse(state.canSave)

        vm.onDigits("1.200.000")
        assertEquals("1200000", state.digits)
        assertTrue(state.canSave)

        vm.onDigits("900000")
        assertFalse(state.canSave)

        vm.onDigits("")
        assertFalse(state.canSave)
        vm.onDigits("000")
        assertFalse(state.canSave)
    }

    @Test
    fun typingKeepsOnlyDigits() = runTest {
        vm.load()

        vm.onDigits("\$1.5a0")

        assertEquals("150", state.digits)
    }

    @Test
    fun guardarIsDisabledAndTheFieldLockedWhileSaving() = runTest {
        vm.load()
        vm.onDigits("1500000")
        val gate = CompletableDeferred<PresupuestoGuardado>()
        api.onCambiarPresupuesto = { _, _ -> gate.await() }

        val job = launch { vm.save() }
        runCurrent()

        assertEquals(PresupuestoSave.Saving, state.save)
        assertFalse(state.canSave)
        vm.save()
        vm.onDigits("2")
        assertEquals("1500000", state.digits)
        assertEquals(1, api.cambiarPresupuestoCalls.size)

        gate.complete(stored.copy(ingresoDeclarado = 1_500_000L))
        job.join()
    }

    @Test
    fun aSuccessfulSaveSendsOnlyTheIncomeOverTheSavedBudgetAndReturnsOnce() = runTest {
        vm.load()
        vm.onDigits("1500000")
        api.onCambiarPresupuesto = { actual, _ -> actual.copy(ingresoDeclarado = 1_500_000L) }

        vm.save()

        assertEquals(listOf(stored to CambioPresupuesto.Ingreso(1_500_000L)), api.cambiarPresupuestoCalls)
        assertEquals(1, savedCalls)
        assertEquals(PresupuestoSave.Idle, state.save)
        assertFalse(state.canSave)
    }

    @Test
    fun aFailedSaveKeepsWhatWasTypedAndAllowsAnotherTry() = runTest {
        vm.load()
        vm.onDigits("1500000")
        api.onCambiarPresupuesto = { _, _ -> throw ApiException(400) }

        vm.save()

        assertEquals(PresupuestoSave.Failed(Failure.Server), state.save)
        assertEquals("1500000", state.digits)
        assertTrue(state.canSave)
        assertEquals(0, savedCalls)

        api.onCambiarPresupuesto = { _, _ -> throw IOException("offline") }
        vm.save()
        assertEquals(PresupuestoSave.Failed(Failure.Connection), state.save)

        api.onCambiarPresupuesto = { actual, _ -> actual }
        vm.save()
        assertEquals(1, savedCalls)
    }

    @Test
    fun typingAgainClearsThePreviousSaveError() = runTest {
        vm.load()
        vm.onDigits("1500000")
        api.onCambiarPresupuesto = { _, _ -> throw ApiException(500) }
        vm.save()

        vm.onDigits("1600000")

        assertEquals(PresupuestoSave.Idle, state.save)
    }

    @Test
    fun anExpiredSessionWhileSavingKeepsTheFieldWithoutAMessage() = runTest {
        vm.load()
        vm.onDigits("1500000")
        api.onCambiarPresupuesto = { _, _ -> throw SessionExpiredException() }

        vm.save()

        assertEquals(PresupuestoSave.Idle, state.save)
        assertEquals("1500000", state.digits)
        assertEquals(0, savedCalls)
    }

    @Test
    fun aFailedLoadShowsTheErrorAndRetryLoadsAgain() = runTest {
        api.onPresupuestoGuardado = { throw IOException("offline") }
        vm.load()
        assertEquals(PresupuestoLoad.Failed(Failure.Connection), state.load)

        api.onPresupuestoGuardado = { throw ApiException(500) }
        vm.load()
        assertEquals(PresupuestoLoad.Failed(Failure.Server), state.load)

        api.onPresupuestoGuardado = { stored }
        vm.load()
        assertEquals(PresupuestoLoad.Loaded, state.load)
        assertEquals("900000", state.digits)
    }

    @Test
    fun anExpiredSessionWhileLoadingKeepsLoading() = runTest {
        api.onPresupuestoGuardado = { throw SessionExpiredException() }

        vm.load()

        assertEquals(PresupuestoLoad.Loading, state.load)
    }
}
