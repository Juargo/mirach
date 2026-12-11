package app.mirachbudget.android.core.networking

import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okio.Buffer
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Before
import org.junit.Test

/** `GET /api/movimientos/exportar` (PRI-04): the file reaches the app byte for byte. */
class MovimientosExportApiTest {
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
        timeoutMillis = 500,
    )

    private val csv = "﻿Fecha;Descripción;Monto;Bloque;Categoría;Origen;Ignorado\r\n2026-12-01;Café;-3500;Gustos;;Manual;No\r\n"
        .toByteArray(Charsets.UTF_8)

    @Test
    fun a200ReturnsTheExactBytesIncludingTheBomAndTheAccents() {
        server.enqueue(
            MockResponse.Builder().code(200).addHeader("Content-Type", "text/csv; charset=utf-8").body(Buffer().write(csv)).build(),
        )

        val received = runBlocking { api().exportarMovimientos() }

        assertArrayEquals(csv, received)
        assertEquals(listOf(0xEF, 0xBB, 0xBF), received.take(3).map { it.toInt() and 0xFF })
        val request = server.takeRequest(1, TimeUnit.SECONDS)!!
        assertEquals("/api/movimientos/exportar", request.url.encodedPath)
        assertEquals("GET", request.method)
        assertEquals("Bearer tok-sent", request.headers["Authorization"])
    }

    @Test
    fun a401WithAnInvalidSessionRelaysTheExpiry() {
        server.enqueue(
            MockResponse.Builder().code(401).addHeader("Content-Type", "application/json")
                .body("""{"code":"SESION_INVALIDA","message":"x"}""").build(),
        )

        assertThrows(SessionExpiredException::class.java) { runBlocking { api().exportarMovimientos() } }

        assertEquals(listOf("tok-sent"), expired)
    }

    @Test
    fun anotherStatusIsAnApiException() {
        server.enqueue(MockResponse.Builder().code(500).body("boom").build())

        val error = assertThrows(ApiException::class.java) { runBlocking { api().exportarMovimientos() } }

        assertEquals(500, error.status)
        assertEquals(emptyList<String>(), expired)
    }
}
