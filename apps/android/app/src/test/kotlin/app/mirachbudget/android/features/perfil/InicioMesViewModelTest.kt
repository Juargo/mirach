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

class InicioMesViewModelTest {
    private val stored = PresupuestoGuardado(PerfilPredefinido.P50_30_20, MetasPresupuesto(5000, 3000, 2000), diaCorte = 25, ingresoDeclarado = 900_000L)
    private val api = FakeMirachApi().apply { onPresupuestoGuardado = { stored } }
    private var savedCalls = 0
    private val vm = InicioMesViewModel(api, onSaved = { savedCalls++ })
    private val state get() = vm.state.value

    @Test
    fun offersDays1To28() {
        assertEquals((1..28).toList(), InicioMesViewModel.DAYS)
    }

    @Test
    fun loadsTheSavedDayAsTheSelection() = runTest {
        assertEquals(PresupuestoLoad.Loading, state.load)

        vm.load()

        assertEquals(PresupuestoLoad.Loaded, state.load)
        assertEquals(25, state.selected)
        assertFalse(state.canSave)
        assertEquals(1, api.presupuestoGuardadoCalls)
    }

    @Test
    fun guardarIsEnabledOnlyForADifferentValidDay() = runTest {
        vm.load()

        vm.select(10)
        assertTrue(state.canSave)

        vm.select(25)
        assertFalse(state.canSave)

        // Outside 1..28 the selection does not move.
        vm.select(29)
        vm.select(0)
        assertEquals(25, state.selected)
    }

    @Test
    fun guardarIsDisabledAndTheSelectionLockedWhileSaving() = runTest {
        vm.load()
        vm.select(10)
        val gate = CompletableDeferred<PresupuestoGuardado>()
        api.onCambiarPresupuesto = { _, _ -> gate.await() }

        val job = launch { vm.save() }
        runCurrent()

        assertEquals(PresupuestoSave.Saving, state.save)
        assertFalse(state.canSave)
        vm.save()
        vm.select(3)
        assertEquals(10, state.selected)
        assertEquals(1, api.cambiarPresupuestoCalls.size)

        gate.complete(stored.copy(diaCorte = 10))
        job.join()
    }

    @Test
    fun aSuccessfulSaveSendsOnlyTheDayOverTheSavedBudgetAndReturnsOnce() = runTest {
        vm.load()
        vm.select(10)
        api.onCambiarPresupuesto = { actual, _ -> actual.copy(diaCorte = 10) }

        vm.save()

        assertEquals(listOf(stored to CambioPresupuesto.DiaCorte(10)), api.cambiarPresupuestoCalls)
        assertEquals(1, savedCalls)
        assertEquals(PresupuestoSave.Idle, state.save)
        assertFalse(state.canSave)
    }

    @Test
    fun aFailedSaveKeepsTheSelectionAndAllowsAnotherTry() = runTest {
        vm.load()
        vm.select(10)
        api.onCambiarPresupuesto = { _, _ -> throw ApiException(400) }

        vm.save()

        assertEquals(PresupuestoSave.Failed(Failure.Server), state.save)
        assertEquals(10, state.selected)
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
    fun choosingAnotherDayClearsThePreviousSaveError() = runTest {
        vm.load()
        vm.select(10)
        api.onCambiarPresupuesto = { _, _ -> throw ApiException(500) }
        vm.save()

        vm.select(11)

        assertEquals(PresupuestoSave.Idle, state.save)
    }

    @Test
    fun anExpiredSessionWhileSavingKeepsTheSelectionWithoutAMessage() = runTest {
        vm.load()
        vm.select(10)
        api.onCambiarPresupuesto = { _, _ -> throw SessionExpiredException() }

        vm.save()

        assertEquals(PresupuestoSave.Idle, state.save)
        assertEquals(10, state.selected)
        assertEquals(0, savedCalls)
    }

    @Test
    fun aFailedLoadShowsTheErrorAndRetryLoadsAgain() = runTest {
        api.onPresupuestoGuardado = { throw IOException("offline") }
        vm.load()
        assertEquals(PresupuestoLoad.Failed(Failure.Connection), state.load)

        api.onPresupuestoGuardado = { stored }
        vm.load()
        assertEquals(PresupuestoLoad.Loaded, state.load)
        assertEquals(25, state.selected)
    }

    @Test
    fun anExpiredSessionWhileLoadingKeepsLoading() = runTest {
        api.onPresupuestoGuardado = { throw SessionExpiredException() }

        vm.load()

        assertEquals(PresupuestoLoad.Loading, state.load)
    }
}
