package app.mirachbudget.android.features.ingresos

import app.mirachbudget.android.core.networking.ApiException
import app.mirachbudget.android.core.networking.ReclasificarException
import app.mirachbudget.android.core.networking.SessionExpiredException
import app.mirachbudget.android.features.ingresos.IngresosSamples.agosto
import app.mirachbudget.android.features.ingresos.IngresosSamples.honorarios
import app.mirachbudget.android.features.ingresos.IngresosSamples.mes
import app.mirachbudget.android.features.ingresos.IngresosSamples.septiembre
import app.mirachbudget.android.features.ingresos.IngresosSamples.sueldo
import app.mirachbudget.android.features.ingresos.IngresosViewModel.Content
import app.mirachbudget.android.features.ingresos.IngresosViewModel.Failure
import app.mirachbudget.android.features.ingresos.IngresosViewModel.IgnoreUndo
import app.mirachbudget.android.features.ingresos.IngresosViewModel.Notice
import app.mirachbudget.android.testing.FakeMirachApi
import java.io.IOException
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class IngresosViewModelTest {
    private val api = FakeMirachApi().apply {
        onIngresosMes = { periodo -> mes(periodo) }
        onPeriodos = { listOf(septiembre, agosto) }
    }
    private var changed = 0

    private fun viewModel() = IngresosViewModel(api, septiembre, onChanged = { changed++ })

    private val IngresosViewModel.current get() = state.value

    private suspend fun loaded(): IngresosViewModel = viewModel().also {
        it.load()
        assertEquals(Content.Loaded(mes()), it.current.content)
    }

    // --- S1: the list

    @Test
    fun startsLoadingThenShowsTheIncomesOfTheMonthItWasOpenedForWithTheApisTotals() = runTest {
        val vm = viewModel()
        assertEquals(Content.Loading, vm.current.content)

        vm.load()

        assertEquals(Content.Loaded(mes()), vm.current.content)
        assertEquals(1_720_000L, (vm.current.content as Content.Loaded).mes.total)
        assertEquals(2, (vm.current.content as Content.Loaded).mes.conteo)
        assertEquals(listOf(septiembre), api.ingresosMesCalls)
        assertEquals(listOf(septiembre, agosto), vm.current.periodos)
    }

    @Test
    fun anEmptyMonthIsLoadedSoTheScreenCanShowItsEmptyState() = runTest {
        api.onIngresosMes = { periodo -> mes(periodo, emptyList()) }
        val vm = viewModel()

        vm.load()

        assertEquals(Content.Loaded(mes(transacciones = emptyList())), vm.current.content)
    }

    @Test
    fun aNetworkErrorIsAConnectionFailureAndRetryAsksForTheSameMonthAgain() = runTest {
        api.onIngresosMes = { throw IOException("offline") }
        val vm = viewModel()
        vm.load()
        assertEquals(Content.Failed(Failure.Connection), vm.current.content)

        api.onIngresosMes = { periodo -> mes(periodo) }
        vm.retry()

        assertEquals(Content.Loaded(mes()), vm.current.content)
        assertEquals(listOf(septiembre, septiembre), api.ingresosMesCalls)
    }

    @Test
    fun serverProblemsAreServerFailures() = runTest {
        api.onIngresosMes = { throw ApiException(500) }
        val vm = viewModel()

        vm.load()

        assertEquals(Content.Failed(Failure.Server), vm.current.content)
    }

    @Test
    fun aRejectedSessionShowsNoError() = runTest {
        api.onIngresosMes = { throw SessionExpiredException() }
        val vm = viewModel()

        vm.load()

        assertEquals(Content.Loading, vm.current.content)
    }

    @Test
    fun theArrowsStepThroughTheMonthsThatHaveDataAndSelectingLoadsThatMonth() = runTest {
        val vm = loaded()
        assertNull(vm.current.siguiente)
        assertEquals(agosto, vm.current.anterior)

        vm.select(agosto)

        assertEquals(agosto, vm.current.periodo)
        assertEquals(Content.Loaded(mes(agosto)), vm.current.content)
        assertEquals(septiembre, vm.current.siguiente)
        assertNull(vm.current.anterior)
    }

    @Test
    fun aFailingPeriodsListDoesNotHideTheIncomes() = runTest {
        api.onPeriodos = { throw IOException("offline") }
        val vm = viewModel()

        vm.load()

        assertEquals(Content.Loaded(mes()), vm.current.content)
        assertEquals(emptyList<Any>(), vm.current.periodos)
    }

    @Test
    fun aFailedRefreshKeepsTheIncomesAndSaysSoAndTheNextSuccessClearsIt() = runTest {
        val vm = loaded()
        api.onIngresosMes = { throw IOException("offline") }

        vm.refresh()

        assertEquals(Content.Loaded(mes()), vm.current.content)
        assertEquals(IngresosMessages.REFRESH_FAILED, vm.current.refreshNotice)

        api.onIngresosMes = { periodo -> mes(periodo) }
        vm.refresh()
        assertNull(vm.current.refreshNotice)
    }

    // --- S3: ignore, notice and undo

    @Test
    fun ignoringAnIncomeSendsTheFlagSaysSoOffersUndoAndReadsTheListAndResumenAgain() = runTest {
        val vm = loaded()
        vm.choose(sueldo)
        assertEquals(sueldo, vm.current.chosen)

        vm.toggleIgnored(sueldo)

        assertEquals(listOf("i1" to true), api.ignorarCalls)
        assertNull(vm.current.chosen)
        assertEquals(Notice("Movimiento ignorado", undo = IgnoreUndo("i1", false)), vm.current.notice)
        assertEquals(1, changed)
        assertEquals(2, api.ingresosMesCalls.size)
    }

    @Test
    fun anIgnoredIncomeIsCountedAgainAndUndoSendsTheOppositeValue() = runTest {
        val ignored = sueldo.copy(ignorado = true)
        val vm = loaded()

        vm.toggleIgnored(ignored)
        assertEquals(listOf("i1" to false), api.ignorarCalls)
        assertEquals(Notice("Movimiento contado de nuevo", undo = IgnoreUndo("i1", true)), vm.current.notice)

        vm.undo()

        assertEquals(listOf("i1" to false, "i1" to true), api.ignorarCalls)
        assertNull(vm.current.notice)
        assertEquals(2, changed)
        assertEquals(3, api.ingresosMesCalls.size)
    }

    @Test
    fun aMovementThatNoLongerExistsSaysSoAndReadsTheListAgain() = runTest {
        val vm = loaded()
        api.onIgnorarMovimiento = { _, _ -> throw ReclasificarException.MovementNotFound() }

        vm.toggleIgnored(sueldo)

        assertEquals(Notice("Ese movimiento ya no existe.", isFailure = true), vm.current.notice)
        assertEquals(0, changed)
        assertEquals(2, api.ingresosMesCalls.size)
    }

    @Test
    fun aNetworkFailureAndAnyOtherFailureSayTheirMessageAndChangeNothing() = runTest {
        val vm = loaded()
        api.onIgnorarMovimiento = { _, _ -> throw IOException("offline") }
        vm.toggleIgnored(sueldo)
        assertEquals(
            Notice("No pudimos actualizar el movimiento. Revisa tu conexión e inténtalo de nuevo.", isFailure = true),
            vm.current.notice,
        )

        api.onIgnorarMovimiento = { _, _ -> throw ApiException(500) }
        vm.toggleIgnored(sueldo)
        assertEquals(Notice("No pudimos actualizar el movimiento. Inténtalo de nuevo.", isFailure = true), vm.current.notice)
        assertEquals(0, changed)
        assertEquals(1, api.ingresosMesCalls.size)
    }

    @Test
    fun anExpiredSessionShowsNoNotice() = runTest {
        val vm = loaded()
        api.onIgnorarMovimiento = { _, _ -> throw SessionExpiredException() }

        vm.toggleIgnored(sueldo)

        assertNull(vm.current.notice)
        assertEquals(false, vm.current.isUpdating)
    }

    @Test
    fun aFailedUndoSaysSoAndKeepsTheList() = runTest {
        val vm = loaded()
        vm.toggleIgnored(sueldo)
        api.onIgnorarMovimiento = { _, _ -> throw IOException("offline") }

        vm.undo()
        assertEquals(Notice("No pudimos deshacer el movimiento. Revisa tu conexión e inténtalo de nuevo.", isFailure = true), vm.current.notice)

        vm.toggleIgnored(sueldo)
        api.onIgnorarMovimiento = { _, _ -> throw ApiException(500) }
        vm.toggleIgnored(honorarios)
        assertEquals(Notice("No pudimos actualizar el movimiento. Inténtalo de nuevo.", isFailure = true), vm.current.notice)
    }

    @Test
    fun aFailedReloadAfterIgnoringKeepsTheListAndSaysSo() = runTest {
        val vm = loaded()
        api.onIngresosMes = { throw IOException("offline") }

        vm.toggleIgnored(sueldo)

        assertEquals(Content.Loaded(mes()), vm.current.content)
        assertEquals(IngresosMessages.REFRESH_FAILED, vm.current.refreshNotice)
        assertEquals(Notice("Movimiento ignorado", undo = IgnoreUndo("i1", false)), vm.current.notice)
    }

    // --- S4: delete a manual income

    @Test
    fun onlyAManualIncomeAsksToBeDeleted() = runTest {
        val vm = loaded()

        vm.askToDelete(sueldo)
        assertNull(vm.current.pendingDeletion)

        vm.askToDelete(honorarios)
        assertEquals(honorarios, vm.current.pendingDeletion)

        vm.cancelDeletion()
        assertNull(vm.current.pendingDeletion)
        assertEquals(emptyList<String>(), api.eliminarManualCalls)
    }

    @Test
    fun confirmingTheDeletionDeletesSaysSoAndReadsTheListAndResumenAgain() = runTest {
        val vm = loaded()
        vm.askToDelete(honorarios)

        vm.confirmDeletion()

        assertEquals(listOf("i2"), api.eliminarManualCalls)
        assertNull(vm.current.pendingDeletion)
        assertEquals(Notice("Movimiento eliminado"), vm.current.notice)
        assertEquals(1, changed)
        assertEquals(2, api.ingresosMesCalls.size)
    }

    @Test
    fun aDeletedIncomeThatIsGoneAlreadySaysSoAndReloads() = runTest {
        val vm = loaded()
        api.onEliminarMovimientoManual = { throw ReclasificarException.MovementNotFound() }
        vm.askToDelete(honorarios)

        vm.confirmDeletion()

        assertEquals(Notice("Ese movimiento ya no existe.", isFailure = true), vm.current.notice)
        assertEquals(1, changed)
        assertEquals(2, api.ingresosMesCalls.size)
    }

    @Test
    fun aFailedDeletionSaysWhyAndChangesNothing() = runTest {
        val vm = loaded()
        api.onEliminarMovimientoManual = { throw IOException("offline") }
        vm.askToDelete(honorarios)
        vm.confirmDeletion()
        assertEquals(
            Notice("No pudimos eliminar el movimiento. Revisa tu conexión e inténtalo de nuevo.", isFailure = true),
            vm.current.notice,
        )

        api.onEliminarMovimientoManual = { throw ApiException(500) }
        vm.askToDelete(honorarios)
        vm.confirmDeletion()
        assertEquals(Notice("No pudimos eliminar el movimiento. Inténtalo de nuevo.", isFailure = true), vm.current.notice)

        api.onEliminarMovimientoManual = { throw SessionExpiredException() }
        vm.askToDelete(honorarios)
        vm.confirmDeletion()
        assertNull(vm.current.notice)
        assertEquals(0, changed)
        assertEquals(1, api.ingresosMesCalls.size)
    }
}
