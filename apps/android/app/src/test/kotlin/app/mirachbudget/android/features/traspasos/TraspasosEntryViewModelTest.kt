package app.mirachbudget.android.features.traspasos

import app.mirachbudget.android.core.networking.ApiException
import app.mirachbudget.android.core.networking.SessionExpiredException
import app.mirachbudget.android.features.traspasos.TraspasosSamples.par
import app.mirachbudget.android.features.traspasos.TraspasosSamples.septiembre
import app.mirachbudget.android.features.traspasos.TraspasosSamples.sugeridos
import app.mirachbudget.android.testing.FakeMirachApi
import java.io.IOException
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Test

/** The entry to screen 25 from Movimientos and Subir cartola: shown only when the API suggests something. */
class TraspasosEntryViewModelTest {
    private val api = FakeMirachApi()

    @Test
    fun countsTheMonthsSuggestions() = runBlocking<Unit> {
        api.onTraspasosSugeridos = { sugeridos(par(1), par(2)) }
        val entry = TraspasosEntryViewModel(api)
        assertEquals(0, entry.count.value)

        entry.refresh(septiembre)

        assertEquals(2, entry.count.value)
        assertEquals(listOf<app.mirachbudget.android.core.networking.Periodo?>(septiembre), api.traspasosSugeridosCalls)
    }

    @Test
    fun withoutAMonthTheLatestIsAsked() = runBlocking<Unit> {
        api.onTraspasosSugeridos = { sugeridos(par(1)) }
        val entry = TraspasosEntryViewModel(api)

        entry.refresh(null)

        assertEquals(1, entry.count.value)
        assertEquals(listOf<app.mirachbudget.android.core.networking.Periodo?>(null), api.traspasosSugeridosCalls)
    }

    @Test
    fun aFailedCallHidesTheEntryInsteadOfBlockingAnything() = runBlocking<Unit> {
        api.onTraspasosSugeridos = { sugeridos(par(1)) }
        val entry = TraspasosEntryViewModel(api)
        entry.refresh(septiembre)
        assertEquals(1, entry.count.value)

        for (failure in listOf<Exception>(IOException("offline"), ApiException(403), ApiException(500), SessionExpiredException())) {
            api.onTraspasosSugeridos = { throw failure }
            entry.refresh(septiembre)
            assertEquals(0, entry.count.value)
            api.onTraspasosSugeridos = { sugeridos(par(1)) }
            entry.refresh(septiembre)
        }
    }

    @Test
    fun anEmptyAnswerHidesIt() = runBlocking<Unit> {
        api.onTraspasosSugeridos = { sugeridos() }
        val entry = TraspasosEntryViewModel(api)

        entry.refresh(septiembre)

        assertEquals(0, entry.count.value)
    }
}
