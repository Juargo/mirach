package app.mirachbudget.android.features.cartolassubidas

import app.mirachbudget.android.core.networking.ApiException
import app.mirachbudget.android.core.networking.CartolaNotFoundException
import app.mirachbudget.android.core.networking.SessionExpiredException
import app.mirachbudget.android.features.cartolassubidas.CartolaDetalleViewModel.Closed
import app.mirachbudget.android.features.cartolassubidas.CartolaDetalleViewModel.Content
import app.mirachbudget.android.features.cartolassubidas.CartolasSubidasViewModel.Failure
import app.mirachbudget.android.testing.FakeMirachApi
import java.io.IOException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CartolaDetalleViewModelTest {
    private val api = FakeMirachApi()
    private var changes = 0
    private val detalle = CartolaDetalleSamples.procesada
    private val id = detalle.cartola.id

    private val list = CartolasSubidasViewModel(api, onChange = { changes++ })
    private fun viewModel() = CartolaDetalleViewModel(api, id, list)

    init {
        api.onCartolasSubidas = { CartolasSubidasSamples.cartolas.filter { it.id !in api.eliminarCartolaCalls } }
    }

    private suspend fun loaded(): CartolaDetalleViewModel {
        api.onCartolaDetalle = { detalle }
        list.load()
        val vm = viewModel()
        vm.load()
        assertEquals(Content.Loaded(detalle), vm.state.value.content)
        return vm
    }

    @Test
    fun loadsTheDetailOfTheGivenImport() = runTest {
        api.onCartolaDetalle = { detalle }
        val vm = viewModel()
        assertEquals(Content.Loading, vm.state.value.content)

        vm.load()

        assertEquals(Content.Loaded(detalle), vm.state.value.content)
        assertEquals(listOf(id), api.cartolaDetalleCalls)
    }

    @Test
    fun aFailedImportLoadsWithoutMovements() = runTest {
        api.onCartolaDetalle = { CartolaDetalleSamples.fallida }
        val vm = viewModel()

        vm.load()

        val content = vm.state.value.content as Content.Loaded
        assertTrue(content.detalle.movimientos.isEmpty())
    }

    @Test
    fun connectionAndServerFailuresAreTypedAndRetryAsksAgain() = runTest {
        api.onCartolaDetalle = { throw IOException("offline") }
        val vm = viewModel()
        vm.load()
        assertEquals(Content.Failed(Failure.Connection), vm.state.value.content)

        api.onCartolaDetalle = { throw ApiException(503) }
        vm.load()
        assertEquals(Content.Failed(Failure.Server), vm.state.value.content)

        api.onCartolaDetalle = { detalle }
        vm.retry()
        assertEquals(Content.Loaded(detalle), vm.state.value.content)
    }

    @Test
    fun anExpiredSessionShowsNoError() = runTest {
        api.onCartolaDetalle = { throw SessionExpiredException() }
        val vm = viewModel()

        vm.load()

        assertEquals(Content.Loading, vm.state.value.content)
    }

    @Test
    fun aMissingImportOnLoadClosesTheDetailAndRefreshesTheList() = runTest {
        api.onCartolaDetalle = { throw CartolaNotFoundException() }
        list.load()
        val vm = viewModel()

        vm.load()

        assertEquals(Closed.Gone, vm.state.value.closed)
        assertEquals(1, changes)
        assertEquals(2, api.cartolasSubidasCalls)
    }

    @Test
    fun aLateAnswerFromAnOlderLoadDoesNotOverwriteTheNewerOne() = runTest {
        val gate = CompletableDeferred<app.mirachbudget.android.core.networking.CartolaDetalle>()
        api.onCartolaDetalle = { gate.await() }
        val vm = viewModel()
        val first = launch { vm.load() }
        runCurrent()
        api.onCartolaDetalle = { detalle }
        vm.load()
        gate.complete(CartolaDetalleSamples.fallida)
        first.join()

        assertEquals(Content.Loaded(detalle), vm.state.value.content)
    }

    // --- deleting from the detail goes through the list's own deletion

    @Test
    fun deletingAsksForConfirmationFirstAndCancelDoesNothing() = runTest {
        val vm = loaded()

        vm.requestDeletion()
        assertTrue(vm.state.value.confirmingDeletion)
        vm.cancelDeletion()

        assertFalse(vm.state.value.confirmingDeletion)
        assertEquals(emptyList<String>(), api.eliminarCartolaCalls)
    }

    @Test
    fun confirmingDeletesWithTheListPathNotifiesAndClosesTheDetail() = runTest {
        val vm = loaded()
        vm.requestDeletion()

        vm.confirmDeletion()

        assertEquals(listOf(id), api.eliminarCartolaCalls)
        assertEquals(1, changes)
        assertEquals(Closed.Deleted, vm.state.value.closed)
        assertFalse(vm.state.value.confirmingDeletion)
        // The list no longer shows the import and says so.
        assertEquals(CartolasSubidasSamples.cartolas.filter { it.id != id }, (list.state.value.content as CartolasSubidasViewModel.Content.Loaded).cartolas)
        assertEquals(CartolasSubidasViewModel.Message.Deleted, list.state.value.message)
    }

    @Test
    fun aMissingImportOnDeleteClosesTheDetailAsGone() = runTest {
        val vm = loaded()
        api.onEliminarCartola = { throw CartolaNotFoundException() }

        vm.confirmDeletion()

        assertEquals(Closed.Gone, vm.state.value.closed)
        assertEquals(1, changes)
    }

    @Test
    fun aDeleteFailureKeepsTheDetailOpenWithTheListsMessage() = runTest {
        val vm = loaded()
        api.onEliminarCartola = { throw IOException("offline") }

        vm.confirmDeletion()

        assertNull(vm.state.value.closed)
        assertEquals(CartolasSubidasViewModel.Message.Failed, vm.state.value.deleteFailure)
        assertEquals(0, changes)
        assertFalse(vm.state.value.isDeleting)
    }

    @Test
    fun anExpiredSessionOnDeleteShowsNothing() = runTest {
        val vm = loaded()
        api.onEliminarCartola = { throw SessionExpiredException() }

        vm.confirmDeletion()

        assertNull(vm.state.value.closed)
        assertNull(vm.state.value.deleteFailure)
    }

    @Test
    fun deletingBeforeTheDetailLoadedDoesNothing() = runTest {
        val vm = viewModel()

        vm.requestDeletion()
        vm.confirmDeletion()

        assertFalse(vm.state.value.confirmingDeletion)
        assertEquals(emptyList<String>(), api.eliminarCartolaCalls)
    }
}
