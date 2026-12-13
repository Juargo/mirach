package app.mirachbudget.android.core.networking

import java.time.Instant
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.SerializationException
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/** The own-transfer endpoints (rule 4) and the `traspaso` flag of rows, through [GeneratedMirachApi] against a fake server. */
class TraspasosApiTest {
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

    private fun empty(code: Int) = server.enqueue(MockResponse.Builder().code(code).build())

    private fun side(id: String, monto: String, origen: String, fecha: String = "2026-09-03T00:00:00.000Z") =
        """{"id":"$id","fecha":"$fecha","descripcion":"TRASPASO $id","monto":"$monto","origen":"$origen"}"""

    private fun suggestions(vararg pairs: Pair<String, String>) =
        """{"periodo":"2026-09","sugerencias":[${pairs.joinToString(",") { """{"cargo":${it.first},"abono":${it.second}}""" }}]}"""

    private fun path(request: mockwebserver3.RecordedRequest) = request.url.encodedPath + (request.url.encodedQuery?.let { "?$it" } ?: "")

    // --- GET /api/traspasos/sugeridos

    @Test
    fun mapsEachSuggestionWithExactMoneyAndSendsThePeriodo() = runBlocking<Unit> {
        json(200, suggestions(side("c1", "9007199254740993", "Banco de Chile") to side("a1", "9007199254740993", "BCI", "2026-09-04T00:00:00.000Z")))

        val result = api().traspasosSugeridos(Periodo(2026, 9))

        assertEquals(Periodo(2026, 9), result.periodo)
        val pair = result.sugerencias.single()
        assertEquals("c1", pair.cargo.id)
        assertEquals("a1", pair.abono.id)
        assertEquals(9_007_199_254_740_993L, pair.cargo.monto)
        assertEquals(Instant.parse("2026-09-04T00:00:00Z"), pair.abono.fecha)
        assertEquals("Banco de Chile", pair.cargo.origen)
        assertEquals("TRASPASO c1", pair.cargo.descripcion)
        val request = checkNotNull(server.takeRequest(5, TimeUnit.SECONDS))
        assertEquals("/api/traspasos/sugeridos?periodo=2026-09", path(request))
    }

    @Test
    fun withoutAPeriodoTheLatestMonthIsAsked() = runBlocking<Unit> {
        json(200, """{"periodo":"2026-10","sugerencias":[]}""")

        val result = api().traspasosSugeridos(null)

        assertEquals(Periodo(2026, 10), result.periodo)
        assertTrue(result.sugerencias.isEmpty())
        assertEquals("/api/traspasos/sugeridos", path(checkNotNull(server.takeRequest(5, TimeUnit.SECONDS))))
    }

    @Test
    fun rejectsSuggestionsTheAppCannotTrust() = runBlocking<Unit> {
        json(200, suggestions(side("c1", "12.5", "BCI") to side("a1", "12", "BCI")))
        assertThrows(SerializationException::class.java) { runBlocking { api().traspasosSugeridos(null) } }

        json(200, """{"periodo":"septiembre","sugerencias":[]}""")
        assertThrows(SerializationException::class.java) { runBlocking { api().traspasosSugeridos(null) } }
    }

    @Test
    fun aMonthOfAnotherPlanKeepsItsStatus() = runBlocking<Unit> {
        json(403, """{"code":"PLAN_PLUS_REQUERIDO"}""")

        assertEquals(403, assertThrows(ApiException::class.java) { runBlocking { api().traspasosSugeridos(Periodo(2026, 1)) } }.status)
    }

    @Test
    fun aRejectedSessionIsReportedWithTheTokenSent() = runBlocking<Unit> {
        json(401, """{"code":"SESION_INVALIDA"}""")

        assertThrows(SessionExpiredException::class.java) { runBlocking { api().traspasosSugeridos(null) } }
        assertEquals(listOf("tok-sent"), expired)
    }

    // --- POST /api/traspasos

    @Test
    fun confirmingSendsThePairAndReturnsTheTransferId() = runBlocking<Unit> {
        json(201, """{"id":"tr-1"}""")

        assertEquals("tr-1", api().confirmarTraspaso("c1", "a1"))

        val request = checkNotNull(server.takeRequest(5, TimeUnit.SECONDS))
        assertEquals("POST", request.method)
        assertEquals("/api/traspasos", path(request))
        assertEquals(setOf(""""cargoId":"c1"""", """"abonoId":"a1""""), request.body?.utf8()?.trim('{', '}')?.split(",")?.toSet())
    }

    @Test
    fun confirmingMapsTheRefusalsTheContractNames() = runBlocking<Unit> {
        json(409, """{"code":"TRASPASO_YA_CONFIRMADO"}""")
        assertThrows(TraspasoException.AlreadyConfirmed::class.java) { runBlocking { api().confirmarTraspaso("c1", "a1") } }

        json(404, """{"code":"TRANSACCION_NO_ENCONTRADA"}""")
        assertThrows(TraspasoException.NotFound::class.java) { runBlocking { api().confirmarTraspaso("c1", "a1") } }

        json(400, """{"code":"TRASPASO_INVALIDO"}""")
        assertThrows(TraspasoException.NoLongerValid::class.java) { runBlocking { api().confirmarTraspaso("c1", "a1") } }

        json(500, "{}")
        assertEquals(500, assertThrows(ApiException::class.java) { runBlocking { api().confirmarTraspaso("c1", "a1") } }.status)
    }

    @Test
    fun confirmingWithARejectedSessionReportsTheExpiry() = runBlocking<Unit> {
        json(401, """{"code":"SESION_INVALIDA"}""")

        assertThrows(SessionExpiredException::class.java) { runBlocking { api().confirmarTraspaso("c1", "a1") } }
        assertEquals(listOf("tok-sent"), expired)
    }

    // --- DELETE /api/traspasos/{id}

    @Test
    fun undoingDeletesTheTransferById() = runBlocking<Unit> {
        empty(204)

        api().deshacerTraspaso("tr-1")

        val request = checkNotNull(server.takeRequest(5, TimeUnit.SECONDS))
        assertEquals("DELETE", request.method)
        assertEquals("/api/traspasos/tr-1", path(request))
    }

    @Test
    fun undoingATransferThatIsGoneIsNotFound() = runBlocking<Unit> {
        json(404, """{"code":"TRASPASO_NO_ENCONTRADO"}""")

        assertThrows(TraspasoException.NotFound::class.java) { runBlocking { api().deshacerTraspaso("tr-1") } }
    }

    // --- POST /api/traspasos/descartados

    @Test
    fun discardingSendsThePair() = runBlocking<Unit> {
        empty(204)

        api().descartarTraspaso("c1", "a1")

        val request = checkNotNull(server.takeRequest(5, TimeUnit.SECONDS))
        assertEquals("POST", request.method)
        assertEquals("/api/traspasos/descartados", path(request))
        assertEquals(setOf(""""cargoId":"c1"""", """"abonoId":"a1""""), request.body?.utf8()?.trim('{', '}')?.split(",")?.toSet())
    }

    @Test
    fun discardingAMovementThatIsGoneIsNotFound() = runBlocking<Unit> {
        json(404, """{"code":"TRANSACCION_NO_ENCONTRADA"}""")

        assertThrows(TraspasoException.NotFound::class.java) { runBlocking { api().descartarTraspaso("c1", "a1") } }
    }

    // --- the `traspaso` flag on rows, and refunds (rule 5)

    private fun incomeItem(id: String, traspaso: Boolean) =
        """{"id":"$id","fecha":"2026-09-03T12:00:00.000Z","descripcion":"X","origen":"BCI","monto":"1000","ignorado":false,"sobregiro":false,"traspaso":$traspaso}"""

    @Test
    fun incomesCarryTheTransferFlagAndAreCountedInNoTotal() = runBlocking<Unit> {
        json(200, """{"fechaInicio":"2026-09-01","fechaFin":"2026-09-30","total":"1000","conteo":2,"transacciones":[${incomeItem("i1", true)},${incomeItem("i2", false)}]}""")

        val rows = api().ingresosMes(Periodo(2026, 9)).transacciones

        assertEquals(listOf(true, false), rows.map { it.traspaso })
        assertTrue(rows[0].outsideTotals)
        assertFalse(rows[1].outsideTotals)
    }

    private fun bucketBody(vararg rows: String, subtotal: String) =
        """{"bucket":"Deseos","periodo":"2026-09","fechaInicio":"2026-09-01","fechaFin":"2026-09-30","fuenteIngreso":"detectado","total":"$subtotal","porcentajeBp":1000,"metaBp":3000,"totalTransacciones":${rows.size},"totalCategorias":1,""" +
            """"grupos":[{"categoriaId":"c-1","nombre":"Ropa","icono":null,"subtotal":"$subtotal","conteo":${rows.size},"transacciones":[${rows.joinToString(",")}]}]}"""

    private fun bucketRow(id: String, monto: String, traspaso: Boolean) =
        """{"id":"$id","fecha":"2026-09-14T00:00:00.000Z","descripcion":"D","origen":"BCI","monto":"$monto","ignorado":false,"traspaso":$traspaso}"""

    @Test
    fun bucketRowsCarryTheTransferFlag() = runBlocking<Unit> {
        json(200, bucketBody(bucketRow("t1", "1000", true), bucketRow("t2", "2000", false), subtotal = "2000"))

        val rows = api().bucketDetalle(Bucket.Deseos, Periodo(2026, 9)).grupos.single().transacciones

        assertEquals(listOf(true, false), rows.map { it.traspaso })
    }

    @Test
    fun aRefundKeepsItsSignInTheRowAndTheCategorySubtotal() = runBlocking<Unit> {
        json(200, bucketBody(bucketRow("t1", "-5000", false), subtotal = "-5000"))

        val detalle = api().bucketDetalle(Bucket.Deseos, Periodo(2026, 9))

        assertEquals(-5_000L, detalle.grupos.single().transacciones.single().monto)
        assertEquals(-5_000L, detalle.grupos.single().subtotal)
        assertEquals(-5_000L, detalle.total)
    }
}
