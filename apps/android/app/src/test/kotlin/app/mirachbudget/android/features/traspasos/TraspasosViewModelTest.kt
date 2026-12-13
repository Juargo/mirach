package app.mirachbudget.android.features.traspasos

import app.mirachbudget.android.core.networking.ApiException
import app.mirachbudget.android.core.networking.SessionExpiredException
import app.mirachbudget.android.core.networking.TraspasoException
import app.mirachbudget.android.core.networking.TraspasosSugeridos
import app.mirachbudget.android.features.traspasos.TraspasosSamples.par
import app.mirachbudget.android.features.traspasos.TraspasosSamples.septiembre
import app.mirachbudget.android.features.traspasos.TraspasosSamples.sugeridos
import app.mirachbudget.android.features.traspasos.TraspasosViewModel.Content
import app.mirachbudget.android.features.traspasos.TraspasosViewModel.Failure
import app.mirachbudget.android.testing.FakeMirachApi
import java.io.IOException
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Screen 25 «Confirmar traspaso propio»: list, confirm, undo, discard and what each failure says. */
class TraspasosViewModelTest {
    private val api = FakeMirachApi()
    private var changes = 0

    private fun viewModel(periodo: app.mirachbudget.android.core.networking.Periodo? = septiembre) =
        TraspasosViewModel(api, periodo, onChanged = { changes++ })

    /** Each suggestions call takes the next answer; the last one repeats. */
    private fun answers(vararg results: TraspasosSugeridos) {
        var index = 0
        api.onTraspasosSugeridos = { results[minOf(index++, results.lastIndex)] }
    }

    private suspend fun loaded(vararg pairs: app.mirachbudget.android.core.networking.TraspasoSugerido): TraspasosViewModel {
        val vm = viewModel()
        vm.load()
        assertEquals(pairs.toList(), (vm.state.value.content as Content.Loaded).sugerencias)
        return vm
    }

    private fun TraspasosViewModel.pairs() = (state.value.content as Content.Loaded).sugerencias

    // --- list

    @Test
    fun startsLoadingThenListsTheMonthsSuggestionsAsTheApiSentThem() = runTest {
        answers(sugeridos(par(1), par(2)))
        val vm = viewModel()
        assertEquals(Content.Loading, vm.state.value.content)

        vm.load()

        assertEquals(Content.Loaded(septiembre, listOf(par(1), par(2))), vm.state.value.content)
        assertEquals(listOf<app.mirachbudget.android.core.networking.Periodo?>(septiembre), api.traspasosSugeridosCalls)
    }

    @Test
    fun withoutAMonthTheApiPicksTheLatestAndItsAnswerNamesIt() = runTest {
        answers(sugeridos(par(1)))
        val vm = viewModel(periodo = null)

        vm.load()

        assertEquals(listOf<app.mirachbudget.android.core.networking.Periodo?>(null), api.traspasosSugeridosCalls)
        assertEquals(septiembre, (vm.state.value.content as Content.Loaded).periodo)
    }

    @Test
    fun noSuggestionsIsALoadedEmptyList() = runTest {
        answers(TraspasosSugeridos(septiembre, emptyList()))
        val vm = viewModel()

        vm.load()

        assertEquals(Content.Loaded(septiembre, emptyList()), vm.state.value.content)
    }

    @Test
    fun aFailedLoadSaysWhetherItWasTheConnectionOrTheServer() = runTest {
        api.onTraspasosSugeridos = { throw IOException("offline") }
        val vm = viewModel()
        vm.load()
        assertEquals(Content.Failed(Failure.Connection), vm.state.value.content)

        api.onTraspasosSugeridos = { throw ApiException(403) }
        vm.retry()
        assertEquals(Content.Failed(Failure.Server), vm.state.value.content)

        answers(sugeridos(par(1)))
        vm.retry()
        assertTrue(vm.state.value.content is Content.Loaded)
    }

    @Test
    fun anExpiredSessionShowsNothingBecauseTheRootIsLeaving() = runTest {
        api.onTraspasosSugeridos = { throw SessionExpiredException() }
        val vm = viewModel()

        vm.load()

        assertEquals(Content.Loading, vm.state.value.content)
    }

    // --- confirm

    @Test
    fun confirmingSendsThePairRemovesItAndOffersToUndo() = runTest {
        answers(sugeridos(par(1), par(2)))
        api.onConfirmarTraspaso = { _, _ -> "tr-1" }
        val vm = loaded(par(1), par(2))

        vm.confirm(par(1))

        assertEquals(listOf("c1" to "a1"), api.confirmarTraspasoCalls)
        assertEquals(listOf(par(2)), vm.pairs())
        assertEquals(TraspasosViewModel.Notice("Traspaso confirmado", isFailure = false, undoTransferId = "tr-1"), vm.state.value.notice)
        assertEquals(1, changes)
    }

    @Test
    fun undoingDeletesTheTransferReadsThePairsAgainAndDropsTheNotice() = runTest {
        answers(sugeridos(par(1), par(2)), sugeridos(par(1), par(2)))
        api.onConfirmarTraspaso = { _, _ -> "tr-1" }
        val vm = loaded(par(1), par(2))
        vm.confirm(par(1))

        vm.undo()

        assertEquals(listOf("tr-1"), api.deshacerTraspasoCalls)
        assertEquals(listOf(par(1), par(2)), vm.pairs())
        assertEquals(2, api.traspasosSugeridosCalls.size)
        assertNull(vm.state.value.notice)
        assertEquals(2, changes)
    }

    @Test
    fun aFailedUndoSaysSoAndKeepsTheList() = runTest {
        answers(sugeridos(par(1)))
        api.onConfirmarTraspaso = { _, _ -> "tr-1" }
        val vm = loaded(par(1))
        vm.confirm(par(1))
        api.onDeshacerTraspaso = { throw IOException("offline") }

        vm.undo()

        assertEquals(
            TraspasosViewModel.Notice("No pudimos guardar el cambio. Revisa tu conexión e inténtalo de nuevo.", isFailure = true, undoTransferId = null),
            vm.state.value.notice,
        )
    }

    // --- discard

    @Test
    fun discardingRemovesThePairWithANoticeThatCannotBeUndone() = runTest {
        answers(sugeridos(par(1), par(2)))
        val vm = loaded(par(1), par(2))

        vm.discard(par(2))

        assertEquals(listOf("c2" to "a2"), api.descartarTraspasoCalls)
        assertEquals(listOf(par(1)), vm.pairs())
        assertEquals(TraspasosViewModel.Notice("No volveremos a sugerir este par.", isFailure = false, undoTransferId = null), vm.state.value.notice)
        assertEquals(1, changes)
    }

    // --- errors

    @Test
    fun eachRefusalSaysWhatHappenedAndReadsTheListAgain() = runTest {
        val cases = listOf(
            TraspasoException.AlreadyConfirmed() to "Uno de estos movimientos ya está en otro traspaso.",
            TraspasoException.NotFound() to "Ese movimiento ya no existe.",
            TraspasoException.NoLongerValid() to "Estos movimientos ya no forman un traspaso.",
        )
        for ((error, text) in cases) {
            api.traspasosSugeridosCalls.clear()
            answers(sugeridos(par(1), par(2)), sugeridos(par(2)))
            api.onConfirmarTraspaso = { _, _ -> throw error }
            val vm = loaded(par(1), par(2))

            vm.confirm(par(1))

            assertEquals(text, vm.state.value.notice?.text)
            assertTrue(vm.state.value.notice?.isFailure == true)
            assertEquals("reloaded after $error", listOf(par(2)), vm.pairs())
            assertEquals(2, api.traspasosSugeridosCalls.size)
        }
    }

    @Test
    fun aRefusedDiscardUsesTheSameWordsAndReloads() = runTest {
        answers(sugeridos(par(1)), sugeridos())
        api.onDescartarTraspaso = { _, _ -> throw TraspasoException.NotFound() }
        val vm = loaded(par(1))

        vm.discard(par(1))

        assertEquals("Ese movimiento ya no existe.", vm.state.value.notice?.text)
        assertEquals(emptyList<app.mirachbudget.android.core.networking.TraspasoSugerido>(), vm.pairs())
        assertEquals(0, changes)
    }

    @Test
    fun aConnectionFailureAndAnyOtherFailureHaveTheirOwnWordsAndKeepThePair() = runTest {
        answers(sugeridos(par(1)))
        val vm = loaded(par(1))

        api.onConfirmarTraspaso = { _, _ -> throw IOException("offline") }
        vm.confirm(par(1))
        assertEquals("No pudimos guardar el cambio. Revisa tu conexión e inténtalo de nuevo.", vm.state.value.notice?.text)

        api.onConfirmarTraspaso = { _, _ -> throw ApiException(500) }
        vm.confirm(par(1))
        assertEquals("No pudimos guardar el cambio. Inténtalo de nuevo.", vm.state.value.notice?.text)

        assertEquals(listOf(par(1)), vm.pairs())
        assertEquals(1, api.traspasosSugeridosCalls.size)
        assertEquals(0, changes)
    }

    @Test
    fun anExpiredSessionOnAWriteSaysNothing() = runTest {
        answers(sugeridos(par(1)))
        val vm = loaded(par(1))
        api.onConfirmarTraspaso = { _, _ -> throw SessionExpiredException() }

        vm.confirm(par(1))

        assertNull(vm.state.value.notice)
        assertEquals(listOf(par(1)), vm.pairs())
    }

    @Test
    fun aPairBeingSavedIsNotSentTwice() = runTest {
        answers(sugeridos(par(1)))
        val gate = kotlinx.coroutines.CompletableDeferred<String>()
        api.onConfirmarTraspaso = { _, _ -> gate.await() }
        val vm = loaded(par(1))

        val first = launch { vm.confirm(par(1)) }
        runCurrent()
        assertTrue(par(1).key in vm.state.value.busy)
        vm.confirm(par(1))
        gate.complete("tr-1")
        first.join()

        assertEquals(1, api.confirmarTraspasoCalls.size)
        assertFalse(par(1).key in vm.state.value.busy)
    }
}
