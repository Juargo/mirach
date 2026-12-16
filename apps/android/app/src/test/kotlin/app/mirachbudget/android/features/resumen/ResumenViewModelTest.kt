package app.mirachbudget.android.features.resumen

import app.mirachbudget.android.core.networking.ApiException
import app.mirachbudget.android.core.networking.LecturaMes
import app.mirachbudget.android.core.networking.MirachApiFactory
import app.mirachbudget.android.core.networking.Periodo
import app.mirachbudget.android.core.networking.ProductEvent
import app.mirachbudget.android.core.networking.PlanCuenta
import app.mirachbudget.android.core.networking.ResumenMes
import app.mirachbudget.android.core.networking.SessionExpiredException
import app.mirachbudget.android.core.session.Session
import app.mirachbudget.android.core.session.SessionController
import app.mirachbudget.android.core.session.SessionController.Phase
import app.mirachbudget.android.features.resumen.ResumenSamples.lectura
import app.mirachbudget.android.features.resumen.ResumenSamples.mes
import app.mirachbudget.android.features.resumen.ResumenSamples.periodo
import app.mirachbudget.android.features.resumen.ResumenViewModel.Failure
import app.mirachbudget.android.features.resumen.ResumenViewModel.State
import app.mirachbudget.android.testing.FakeMirachApi
import app.mirachbudget.android.testing.InMemorySessionStore
import java.io.IOException
import java.net.SocketTimeoutException
import java.time.Instant
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.SerializationException
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class ResumenViewModelTest {
    private val api = FakeMirachApi()

    private fun periodos(vararg texts: String): List<Periodo> = texts.map(::periodo)

    private val handled = InMemoryTeSirvioHandledStore()

    private fun viewModel() = ResumenViewModel(api, handled)

    private fun answers(vararg months: ResumenMes) {
        api.onResumen = { p -> months.firstOrNull { p == null || it.periodo == p } ?: error("no month for $p") }
    }

    @Test
    fun startsLoadingThenShowsTheMonthTheApiResolved() = runTest {
        answers(mes("2026-09"))
        api.onPeriodos = { periodos("2026-09") }
        val vm = viewModel()
        assertEquals(State.Loading, vm.state.value)

        vm.load()

        assertEquals(State.Loaded(mes("2026-09")), vm.state.value)
        // First load never names a period: the API picks the latest month with movements.
        assertEquals(listOf<Periodo?>(null), api.resumenCalls)
    }

    @Test
    fun aMonthWithoutIncomeIsStillLoadedSoTheScreenCanShowItsEmptyState() = runTest {
        val empty = mes("2026-07", ingreso = 0, sinIngreso = true, totals = listOf(0, 0, 0))
        answers(empty)
        api.onPeriodos = { emptyList() }
        val vm = viewModel()

        vm.load()

        assertEquals(State.Loaded(empty), vm.state.value)
    }

    @Test
    fun aNetworkErrorShowsAConnectionFailureAndRetryRecovers() = runTest {
        api.onResumen = { throw IOException("offline") }
        api.onPeriodos = { periodos("2026-09") }
        val vm = viewModel()

        vm.load()
        assertEquals(State.Failed(Failure.Connection), vm.state.value)

        answers(mes("2026-09"))
        vm.retry()

        assertEquals(State.Loaded(mes("2026-09")), vm.state.value)
    }

    @Test
    fun aTimeoutIsAConnectionFailureToo() = runTest {
        api.onResumen = { throw SocketTimeoutException() }
        api.onPeriodos = { emptyList() }
        val vm = viewModel()

        vm.load()

        assertEquals(State.Failed(Failure.Connection), vm.state.value)
    }

    @Test
    fun serverAndDecodingProblemsAreServerFailures() = runTest {
        for (error in listOf(ApiException(503), SerializationException("bad"))) {
            api.onResumen = { throw error }
            api.onPeriodos = { emptyList() }
            val vm = viewModel()

            vm.load()

            assertEquals(State.Failed(Failure.Server), vm.state.value)
        }
    }

    @Test
    fun cancellationIsNeverShownAsAnError() = runTest {
        api.onResumen = { throw CancellationException("screen left") }
        api.onPeriodos = { emptyList() }
        val vm = viewModel()

        assertThrows(CancellationException::class.java) { runBlocking { vm.load() } }

        assertEquals(State.Loading, vm.state.value)
    }

    @Test
    fun startPicksUpAnInterruptedLoadButNeverRepeatsALoadedScreen() = runTest {
        answers(mes("2026-09"))
        api.onPeriodos = { periodos("2026-09") }
        val vm = viewModel()

        vm.start()
        vm.start() // e.g. rotation: the screen is composed again

        assertEquals(State.Loaded(mes("2026-09")), vm.state.value)
        assertEquals(1, api.resumenCalls.size)
    }

    @Test
    fun retryAfterAFailureAsksForTheSameMonthAgain() = runTest {
        answers(mes("2026-09"), mes("2026-08"))
        api.onPeriodos = { periodos("2026-09", "2026-08") }
        val vm = viewModel()
        vm.load()
        api.onResumen = { throw ApiException(503) }
        vm.select(periodo("2026-08"))
        assertEquals(State.Failed(Failure.Server), vm.state.value)

        answers(mes("2026-08"))
        vm.retry()

        assertEquals(listOf<Periodo?>(null, periodo("2026-08"), periodo("2026-08")), api.resumenCalls)
        assertEquals(State.Loaded(mes("2026-08")), vm.state.value)
    }

    @Test
    fun arrowsWalkThePeriodsListAndStopAtTheEnds() = runTest {
        answers(mes("2026-08"), mes("2026-09"), mes("2026-06"))
        api.onPeriodos = { periodos("2026-09", "2026-08", "2026-06") }
        val vm = viewModel()
        api.onResumen = { mes("2026-08") }
        vm.load()

        // The list is most recent first: older = next in the list, and months without data are skipped.
        assertEquals(periodo("2026-09"), vm.siguiente)
        assertEquals(periodo("2026-06"), vm.anterior)

        api.onResumen = { mes("2026-09") }
        vm.select(checkNotNull(vm.siguiente))
        assertNull(vm.siguiente)
        assertEquals(periodo("2026-08"), vm.anterior)

        api.onResumen = { mes("2026-06") }
        vm.select(periodo("2026-06"))
        assertNull(vm.anterior)
        assertEquals(periodo("2026-08"), vm.siguiente)
    }

    @Test
    fun switchingMonthHidesTheOldOneWhileTheNewOneLoads() = runTest {
        answers(mes("2026-09"))
        api.onPeriodos = { periodos("2026-09", "2026-08") }
        val vm = viewModel()
        vm.load()
        val gate = CompletableDeferred<ResumenMes>()
        api.onResumen = { gate.await() }

        val switching = launch { vm.select(periodo("2026-08")) }
        runCurrent()

        assertEquals(State.Loading, vm.state.value)
        gate.complete(mes("2026-08"))
        switching.join()
        assertEquals(State.Loaded(mes("2026-08")), vm.state.value)
    }

    @Test
    fun aLateAnswerForAnOlderChoiceDoesNotOverwriteTheNewerOne() = runTest {
        answers(mes("2026-09"))
        api.onPeriodos = { periodos("2026-09", "2026-08", "2026-07") }
        val vm = viewModel()
        vm.load()
        val slow = CompletableDeferred<ResumenMes>()
        api.onResumen = { p -> if (p == periodo("2026-07")) slow.await() else mes("2026-08") }

        val first = launch { vm.select(periodo("2026-07")) }
        runCurrent()
        vm.select(periodo("2026-08"))
        slow.complete(mes("2026-07"))
        first.join()

        assertEquals(State.Loaded(mes("2026-08")), vm.state.value)
    }

    @Test
    fun aLateFailureForAnOlderChoiceDoesNotReplaceTheNewerMonthEither() = runTest {
        answers(mes("2026-09"))
        api.onPeriodos = { periodos("2026-09", "2026-08", "2026-07") }
        val vm = viewModel()
        vm.load()
        val slow = CompletableDeferred<ResumenMes>()
        api.onResumen = { p -> if (p == periodo("2026-07")) slow.await() else mes("2026-08") }

        val first = launch { vm.select(periodo("2026-07")) }
        runCurrent()
        vm.select(periodo("2026-08"))
        slow.completeExceptionally(IOException("late"))
        first.join()

        assertEquals(State.Loaded(mes("2026-08")), vm.state.value)
    }

    @Test
    fun refreshKeepsTheContentAndShowsFreshData() = runTest {
        answers(mes("2026-09"))
        api.onPeriodos = { periodos("2026-09") }
        val vm = viewModel()
        vm.load()
        answers(mes("2026-09", ingreso = 2_000_000))

        vm.refresh()

        assertEquals(State.Loaded(mes("2026-09", ingreso = 2_000_000)), vm.state.value)
        assertEquals(listOf<Periodo?>(null, periodo("2026-09")), api.resumenCalls)
        assertFalse(vm.refreshing.value)
    }

    @Test
    fun refreshIsShownWhileItRunsAndNeverBlanksTheMonth() = runTest {
        answers(mes("2026-09"))
        api.onPeriodos = { periodos("2026-09") }
        val vm = viewModel()
        vm.load()
        val gate = CompletableDeferred<ResumenMes>()
        api.onResumen = { gate.await() }

        val refreshing = launch { vm.refresh() }
        runCurrent()

        assertTrue(vm.refreshing.value)
        assertEquals(State.Loaded(mes("2026-09")), vm.state.value)
        gate.complete(mes("2026-09"))
        refreshing.join()
        assertFalse(vm.refreshing.value)
    }

    @Test
    fun aFailedRefreshKeepsTheMonthOnScreen() = runTest {
        answers(mes("2026-09"))
        api.onPeriodos = { periodos("2026-09") }
        val vm = viewModel()
        vm.load()
        api.onResumen = { throw SocketTimeoutException() }

        vm.refresh()

        assertEquals(State.Loaded(mes("2026-09")), vm.state.value)
        assertFalse(vm.refreshing.value)
    }

    @Test
    fun aCancelledRefreshResetsTheIndicatorAndRethrows() = runTest {
        answers(mes("2026-09"))
        api.onPeriodos = { periodos("2026-09") }
        val vm = viewModel()
        vm.load()
        api.onResumen = { throw CancellationException("left") }

        assertThrows(CancellationException::class.java) { runBlocking { vm.refresh() } }

        assertFalse(vm.refreshing.value)
        assertEquals(State.Loaded(mes("2026-09")), vm.state.value)
    }

    @Test
    fun aFailingPeriodsListDoesNotHideTheSummary() = runTest {
        answers(mes("2026-09"))
        api.onPeriodos = { throw SocketTimeoutException() }
        val vm = viewModel()

        vm.load()

        assertEquals(State.Loaded(mes("2026-09")), vm.state.value)
        assertTrue(vm.periodos.value.isEmpty())
        assertNull(vm.anterior)
        assertNull(vm.siguiente)
    }

    @Test
    fun aRejectedSessionShowsNoError() = runTest {
        api.onResumen = { throw SessionExpiredException() }
        api.onPeriodos = { throw SessionExpiredException() }
        val vm = viewModel()

        vm.load()

        assertEquals(State.Loading, vm.state.value)
    }

    // The timeout turns a request without a queued answer into a fast failure: without it, that
    // request waits for the OkHttp read timeout and the test passes or fails by timing.
    @Test(timeout = 10_000)
    fun aRejectedSessionSignsOutThroughTheSingle401PathAndShowsNoError() = runBlocking<Unit> {
        val server = MockWebServer().apply { start() }
        try {
            server.enqueue(
                MockResponse.Builder().code(401).addHeader("Content-Type", "application/json")
                    .body("""{"message":"x","code":"SESION_INVALIDA"}""").build(),
            )
            // One answer per request of the first load: the month, its reading, the month list and the plan.
            repeat(3) {
                server.enqueue(
                    MockResponse.Builder().code(401).addHeader("Content-Type", "application/json")
                        .body("""{"message":"x","code":"SESION_INVALIDA"}""").build(),
                )
            }
            val store = InMemorySessionStore(Session("tok-sent", "u-1", Instant.parse("2030-01-01T00:00:00Z")))
            var controller: SessionController? = null
            val real = MirachApiFactory.create(
                baseUrl = server.url("/").toString(),
                apiKey = "k",
                tokenProvider = { store.load()?.token },
                onSessionExpired = { controller?.sessionExpired(it) },
            )
            controller = SessionController(real, store).also { it.signIn(checkNotNull(store.load())) }
            val vm = ResumenViewModel(real, handled)

            vm.load()

            assertEquals(Phase.SignedOut, controller.phase.value)
            assertNull(store.load())
            assertTrue("an expired session must not show an error", vm.state.value !is State.Failed)
        } finally {
            server.close()
        }
    }

    // --- «¿Te sirvió este resumen?» (S4)

    @Test
    fun theCardShowsAfterAConfirmedImportThatWasNotAnsweredYet() {
        val vm = viewModel()

        vm.importConfirmed("ing-1")

        assertEquals("ing-1", vm.teSirvioIngestaId.value)
    }

    // --- resumen_visto (S2, S5)

    private fun summaryViews() = api.events.filterIsInstance<ProductEvent.SummaryViewed>().map { it.withData }

    @Test
    fun theFirstLoadSendsOneSummaryViewedWithData() = runTest {
        answers(mes("2026-09"))
        api.onPeriodos = { periodos("2026-09") }

        viewModel().load()

        assertEquals(listOf(true), summaryViews())
    }

    @Test
    fun aMonthWithoutIncomeIsSentWithoutData() = runTest {
        answers(mes("2026-07", ingreso = 0, sinIngreso = true, totals = listOf(0, 0, 0)))
        api.onPeriodos = { emptyList() }

        viewModel().load()

        assertEquals(listOf(false), summaryViews())
    }

    @Test
    fun changingMonthSendsAnotherEventButRefreshingDoesNot() = runTest {
        answers(mes("2026-09"), mes("2026-08", ingreso = 0, sinIngreso = true, totals = listOf(0, 0, 0)))
        api.onPeriodos = { periodos("2026-09", "2026-08") }
        val vm = viewModel()
        vm.load()

        vm.select(periodo("2026-08"))
        assertEquals(listOf(true, false), summaryViews())

        vm.refresh()
        assertEquals(listOf(true, false), summaryViews())
    }

    @Test
    fun aFailedLoadSendsNoSummaryViewed() = runTest {
        api.onResumen = { throw IOException("offline") }
        api.onPeriodos = { emptyList() }

        viewModel().load()

        assertTrue(summaryViews().isEmpty())
    }

    @Test
    fun aFailedSendNeverChangesTheSummary() = runTest {
        answers(mes("2026-09"))
        api.onPeriodos = { periodos("2026-09") }
        api.onSendEvent = { throw ApiException(500) }
        val vm = viewModel()

        vm.load()

        assertEquals(State.Loaded(mes("2026-09")), vm.state.value)
    }

    @Test
    fun theCardIsHiddenWhenNoImportWasConfirmed() {
        assertNull(viewModel().teSirvioIngestaId.value)
    }

    @Test
    fun yesSendsOneEventWithSiThenHidesAndRecordsTheImport() = runTest {
        val vm = viewModel()
        vm.importConfirmed("ing-1")

        vm.answerTeSirvio(true)

        assertEquals(listOf(true), api.respuestasTeSirvio)
        assertNull(vm.teSirvioIngestaId.value)
        assertTrue(handled.isHandled("ing-1"))
    }

    @Test
    fun noSendsOneEventWithNoThenHidesAndRecordsTheImport() = runTest {
        val vm = viewModel()
        vm.importConfirmed("ing-1")

        vm.answerTeSirvio(false)

        assertEquals(listOf(false), api.respuestasTeSirvio)
        assertNull(vm.teSirvioIngestaId.value)
        assertTrue(handled.isHandled("ing-1"))
    }

    @Test
    fun dismissingSendsNothingHidesAndRecordsTheImport() {
        val vm = viewModel()
        vm.importConfirmed("ing-1")

        vm.dismissTeSirvio()

        assertTrue(api.respuestasTeSirvio.isEmpty())
        assertNull(vm.teSirvioIngestaId.value)
        assertTrue(handled.isHandled("ing-1"))
    }

    @Test
    fun anImportAlreadyHandledNeverShowsTheCardAgain() {
        handled.markHandled("ing-1")
        val vm = viewModel()

        vm.importConfirmed("ing-1")

        assertNull(vm.teSirvioIngestaId.value)
    }

    @Test
    fun aFailedSendIsIgnoredAndTheCardStillHidesAndRecords() = runTest {
        api.onSendEvent = { throw IOException("offline") }
        val vm = viewModel()
        vm.importConfirmed("ing-1")

        vm.answerTeSirvio(true)

        assertNull(vm.teSirvioIngestaId.value)
        assertTrue(handled.isHandled("ing-1"))
    }

    // --- end of trial notice (PLA-09)

    private fun trial(aviso: Int?) = PlanCuenta(
        esPlus = true,
        origen = PlanCuenta.Origen.Prueba,
        venceEn = Instant.parse("2026-12-15T15:00:00Z"),
        renueva = false,
        producto = null,
        tienda = null,
        prueba = PlanCuenta.Prueba(Instant.parse("2026-12-15T15:00:00Z"), vigente = true, avisoDiasRestantes = aviso),
        fundador = null,
    )

    private fun aMonth() {
        answers(mes("2026-09"))
        api.onPeriodos = { periodos("2026-09") }
    }

    @Test
    fun theNoticeShowsInsideTheNoticePeriod() = runTest {
        aMonth()
        api.onPlan = { trial(aviso = 3) }
        val vm = viewModel()
        assertNull(vm.avisoFinDePrueba.value)

        vm.load()

        assertEquals("Tu prueba Plus termina en 3 días", vm.avisoFinDePrueba.value)
    }

    @Test
    fun thereIsNoNoticeOutsideTheNoticePeriod() = runTest {
        aMonth()
        api.onPlan = { trial(aviso = null) }
        val vm = viewModel()

        vm.load()

        assertNull(vm.avisoFinDePrueba.value)
        assertEquals(State.Loaded(mes("2026-09")), vm.state.value)
    }

    @Test
    fun aFailedPlanCheckShowsNoNoticeAndTheSummaryLoadsAnyway() = runTest {
        aMonth()
        api.onPlan = { throw IOException("offline") }
        val vm = viewModel()

        vm.load()

        assertNull(vm.avisoFinDePrueba.value)
        assertEquals(State.Loaded(mes("2026-09")), vm.state.value)
    }

    @Test
    fun pullToRefreshReadsThePlanAgainAndAFailedCheckKeepsTheNotice() = runTest {
        aMonth()
        api.onPlan = { trial(aviso = 3) }
        val vm = viewModel()
        vm.load()

        api.onPlan = { trial(aviso = 2) }
        vm.refresh()
        assertEquals("Tu prueba Plus termina en 2 días", vm.avisoFinDePrueba.value)

        api.onPlan = { throw ApiException(503) }
        vm.refresh()
        assertEquals("Tu prueba Plus termina en 2 días", vm.avisoFinDePrueba.value)

        // The trial ended or a purchase went through: the notice goes away.
        api.onPlan = { trial(aviso = null) }
        vm.refresh()
        assertNull(vm.avisoFinDePrueba.value)
    }

    @Test
    fun changingMonthDoesNotReadThePlanAgain() = runTest {
        answers(mes("2026-09"), mes("2026-08"))
        api.onPeriodos = { periodos("2026-09", "2026-08") }
        api.onPlan = { trial(aviso = 3) }
        val vm = viewModel()
        vm.load()

        vm.select(periodo("2026-08"))

        assertEquals(1, api.planCalls)
        assertEquals("Tu prueba Plus termina en 3 días", vm.avisoFinDePrueba.value)
    }

    @Test
    fun theReadingLoadsWithTheMonthAndAsksForTheSamePeriodo() = runTest {
        answers(mes("2026-09"), mes("2026-08"))
        api.onLectura = { p -> lectura(periodo = p?.apiValue ?: "2026-09") }
        api.onPeriodos = { periodos("2026-09", "2026-08") }
        val vm = viewModel()

        vm.load()
        assertEquals(State.Loaded(mes("2026-09"), lectura()), vm.state.value)
        vm.select(periodo("2026-08"))

        assertEquals(State.Loaded(mes("2026-08"), lectura(periodo = "2026-08")), vm.state.value)
        assertEquals(api.resumenCalls, api.lecturaCalls)
        assertEquals(listOf<Periodo?>(null, periodo("2026-08")), api.lecturaCalls)
    }

    @Test
    fun aFailedReadingLeavesTheMonthLoadedWithoutIt() = runTest {
        answers(mes("2026-09"))
        api.onLectura = { throw ApiException(403) }
        api.onPeriodos = { periodos("2026-09") }
        val vm = viewModel()

        vm.load()

        assertEquals(State.Loaded(mes("2026-09"), null), vm.state.value)
    }

    @Test
    fun aReadingOfAnotherMonthIsNotShownWithTheSummary() = runTest {
        // Without a periodo, each call lets the API pick the latest month; a cartola imported in
        // between can make them pick different months.
        answers(mes("2026-09"))
        api.onLectura = { lectura(periodo = "2026-10") }
        api.onPeriodos = { periodos("2026-09") }
        val vm = viewModel()

        vm.load()

        assertEquals(State.Loaded(mes("2026-09"), null), vm.state.value)
    }

    @Test
    fun aFailedResumenStillFailsWhateverTheReadingSays() = runTest {
        api.onResumen = { throw ApiException(503) }
        api.onLectura = { lectura() }
        api.onPeriodos = { periodos("2026-09") }
        val vm = viewModel()

        vm.load()

        assertEquals(State.Failed(Failure.Server), vm.state.value)
    }

    @Test
    fun changingMonthShowsNothingOfThePreviousReadingWhileLoading() = runTest {
        answers(mes("2026-09"), mes("2026-08"))
        api.onLectura = { lectura() }
        api.onPeriodos = { periodos("2026-09", "2026-08") }
        val vm = viewModel()
        vm.load()
        val gate = CompletableDeferred<ResumenMes>()
        api.onResumen = { gate.await() }

        val switching = launch { vm.select(periodo("2026-08")) }
        runCurrent()

        assertEquals(State.Loading, vm.state.value)
        gate.complete(mes("2026-08"))
        switching.join()
    }

    @Test
    fun theReadingOfAMonthThatFailsDoesNotKeepTheOneOfThePreviousMonth() = runTest {
        answers(mes("2026-09"), mes("2026-08"))
        api.onLectura = { lectura() }
        api.onPeriodos = { periodos("2026-09", "2026-08") }
        val vm = viewModel()
        vm.load()

        api.onLectura = { throw IOException("offline") }
        vm.select(periodo("2026-08"))

        assertEquals(State.Loaded(mes("2026-08"), null), vm.state.value)
    }

    @Test
    fun aLateReadingForAnOlderChoiceIsDropped() = runTest {
        answers(mes("2026-09"))
        api.onPeriodos = { periodos("2026-09", "2026-08", "2026-07") }
        val vm = viewModel()
        vm.load()
        val gate = CompletableDeferred<LecturaMes>()
        api.onResumen = { mes("2026-07") }
        api.onLectura = { p -> if (p == periodo("2026-07")) gate.await() else lectura(periodo = "2026-08", frase = "August") }
        val first = launch { vm.select(periodo("2026-07")) }
        runCurrent()

        answers(mes("2026-08"))
        vm.select(periodo("2026-08"))
        gate.complete(lectura(periodo = "2026-07", frase = "July"))
        first.join()

        assertEquals(State.Loaded(mes("2026-08"), lectura(periodo = "2026-08", frase = "August")), vm.state.value)
    }

    @Test
    fun refreshingKeepsTheMonthAndItsReadingWhenTheResumenFails() = runTest {
        answers(mes("2026-09"))
        api.onLectura = { lectura() }
        api.onPeriodos = { periodos("2026-09") }
        val vm = viewModel()
        vm.load()

        api.onResumen = { throw IOException("offline") }
        api.onLectura = { lectura(frase = "new") }
        vm.refresh()

        assertEquals(State.Loaded(mes("2026-09"), lectura()), vm.state.value)
    }
}
