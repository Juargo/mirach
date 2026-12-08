package app.mirachbudget.android.core.networking

import java.time.LocalDate
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.SerializationException
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Before
import org.junit.Test

/** `GET /api/resumen/lectura` through [GeneratedMirachApi] against a fake server. */
class LecturaApiTest {
    private val server = MockWebServer()
    private val expired = mutableListOf<String>()

    @Before
    fun setUp() = server.start()

    @After
    fun tearDown() = server.close()

    private fun api(): MirachApi = MirachApiFactory.create(
        baseUrl = server.url("/").toString(),
        apiKey = "key-1",
        tokenProvider = { "tok-sent" },
        onSessionExpired = { expired += it },
    )

    private fun json(code: Int, body: String) =
        server.enqueue(MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build())

    private fun body(periodo: String = "2026-10", datosHasta: String = "\"2026-10-18\"", sinGastar: String = "\"120000\"", frase: String = """{"texto":"Vas bien.","bloque":null,"monto":null,"montoDesconocido":null,"desvioBp":null,"desvioDesconocidoBp":null}""") =
        """{"periodo":"$periodo","fechaInicio":"2026-10-01","fechaFin":"2026-10-31","datosHasta":$datosHasta,"sinGastar":$sinGastar,"cantidadDesconocido":0,"frase":$frase}"""

    @Test
    fun mapsTheThreeItemsAndSendsThePeriodo() = runBlocking<Unit> {
        json(200, body())

        val lectura = api().lectura(Periodo(2026, 10))

        assertEquals(LecturaMes(Periodo(2026, 10), LocalDate.of(2026, 10, 18), "Vas bien.", 120_000L), lectura)
        val request = checkNotNull(server.takeRequest(5, TimeUnit.SECONDS))
        assertEquals("/api/resumen/lectura?periodo=2026-10", request.url.encodedPath + "?" + request.url.encodedQuery)
    }

    @Test
    fun withoutAPeriodoItAsksTheApiToChoose() = runBlocking<Unit> {
        json(200, body())

        api().lectura(null)

        assertNull(checkNotNull(server.takeRequest(5, TimeUnit.SECONDS)).url.encodedQuery)
    }

    @Test
    fun everyNullableFieldMapsToNull() = runBlocking<Unit> {
        json(200, body(datosHasta = "null", sinGastar = "null", frase = "null"))

        assertEquals(LecturaMes(Periodo(2026, 10), null, null, null), api().lectura(null))
    }

    @Test
    fun zeroSinGastarIsZeroNotMissing() = runBlocking<Unit> {
        json(200, body(sinGastar = "\"0\""))

        assertEquals(0L, api().lectura(null).sinGastar)
    }

    @Test
    fun aMalformedDateOrMoneyIsRejectedInsteadOfShownWrong() = runBlocking<Unit> {
        json(200, body(datosHasta = "\"18/10/2026\""))
        assertThrows(SerializationException::class.java) { runBlocking { api().lectura(null) } }

        json(200, body(sinGastar = "\"12.5\""))
        assertThrows(SerializationException::class.java) { runBlocking { api().lectura(null) } }

        json(200, body(periodo = "octubre"))
        assertThrows(SerializationException::class.java) { runBlocking { api().lectura(null) } }
    }

    @Test
    fun aServerErrorThrowsAndAnExpiredSessionIsReported() = runBlocking<Unit> {
        json(503, "{}")
        assertThrows(ApiException::class.java) { runBlocking { api().lectura(null) } }

        json(401, """{"code":"SESION_INVALIDA"}""")
        assertThrows(SessionExpiredException::class.java) { runBlocking { api().lectura(null) } }
    }
}
