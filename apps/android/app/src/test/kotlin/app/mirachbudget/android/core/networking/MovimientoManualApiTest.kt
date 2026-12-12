package app.mirachbudget.android.core.networking

import java.time.LocalDate
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Before
import org.junit.Test

/** `POST /api/movimientos` and `DELETE /api/movimientos/{id}` of [GeneratedMirachApi] against a fake server. */
class MovimientoManualApiTest {
    private val server = MockWebServer()
    private val expired = mutableListOf<String>()

    @Before
    fun setUp() = server.start()

    @After
    fun tearDown() = server.close()

    private fun api(token: String? = "tok-sent"): MirachApi = MirachApiFactory.create(
        baseUrl = server.url("/").toString(),
        apiKey = "key-1",
        tokenProvider = { token },
        onSessionExpired = { expired += it },
        timeoutMillis = 500,
    )

    private fun json(code: Int, body: String) =
        server.enqueue(MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build())

    private fun request() = checkNotNull(server.takeRequest(5, TimeUnit.SECONDS)) { "no request" }

    private val created = """{"id":"m-1","fecha":"2026-12-10","descripcion":"Almuerzo","cargo":"4500","abono":"0","bucket":"Deseos","categoriaId":"c-1","origen":"Manual"}"""
    private val restaurantes = CategoriaCatalogo("c-1", "Restaurantes", Bucket.Deseos, "utensils")
    private val gasto = NuevoMovimientoManual.Gasto(LocalDate.of(2026, 12, 10), "Almuerzo", 4_500, restaurantes)
    private val ingreso = NuevoMovimientoManual.Ingreso(LocalDate.of(2026, 12, 1), "Sueldo", 1_200_000)

    // --- POST /api/movimientos

    @Test
    fun aGastoSendsTheTypeDateDescriptionAmountAsTextAndTheCategorysBucket() = runBlocking<Unit> {
        json(201, created)

        api().registrarMovimientoManual(gasto)

        val r = request()
        assertEquals("POST", r.method)
        assertEquals("/api/movimientos", r.url.encodedPath)
        assertEquals("Bearer tok-sent", r.headers["Authorization"])
        assertEquals(
            Json.parseToJsonElement(
                """{"tipo":"Gasto","fecha":"2026-12-10","descripcion":"Almuerzo","monto":"4500","bucket":"Deseos","categoriaId":"c-1"}""",
            ),
            Json.parseToJsonElement(r.body!!.utf8()),
        )
    }

    @Test
    fun anIngresoSendsNeitherBucketNorCategoryNotEvenNull() = runBlocking<Unit> {
        json(201, created)

        api().registrarMovimientoManual(ingreso)

        assertEquals(
            Json.parseToJsonElement("""{"tipo":"Ingreso","fecha":"2026-12-01","descripcion":"Sueldo","monto":"1200000"}"""),
            Json.parseToJsonElement(request().body!!.utf8()),
        )
    }

    @Test
    fun aRejectedBodyCarriesTheCodeOfTheServer() {
        json(400, """{"message":"La fecha no puede ser futura","code":"FECHA_FUTURA"}""")

        val error = assertThrows(MovimientoManualException.Rechazado::class.java) { runBlocking { api().registrarMovimientoManual(gasto) } }

        assertEquals("FECHA_FUTURA", error.code)
    }

    @Test
    fun aRejectedBodyWithoutACodeIsStillTyped() {
        json(400, """{"message":"x"}""")

        val error = assertThrows(MovimientoManualException.Rechazado::class.java) { runBlocking { api().registrarMovimientoManual(ingreso) } }

        assertNull(error.code)
    }

    @Test
    fun theFreePlanRefusalIsTyped() {
        json(403, """{"message":"Esta función es parte de Mirach Plus.","code":"PLAN_PLUS_REQUERIDO"}""")

        assertThrows(MovimientoManualException.PlusRequerido::class.java) { runBlocking { api().registrarMovimientoManual(gasto) } }
    }

    @Test
    fun anExpiredSessionGoesThroughTheRelayAndOtherFailuresKeepTheirStatus() {
        json(401, """{"message":"x","code":"SESION_INVALIDA"}""")
        assertThrows(SessionExpiredException::class.java) { runBlocking { api().registrarMovimientoManual(gasto) } }
        assertEquals(listOf("tok-sent"), expired)

        json(500, "{}")
        assertEquals(500, assertThrows(ApiException::class.java) { runBlocking { api().registrarMovimientoManual(gasto) } }.status)
    }

    // --- DELETE /api/movimientos/{id}

    @Test
    fun deleteSendsTheIdInThePathWithTheDeleteMethod() = runBlocking<Unit> {
        server.enqueue(MockResponse.Builder().code(204).build())

        api().eliminarMovimientoManual("m-1")

        val r = request()
        assertEquals("DELETE", r.method)
        assertEquals("/api/movimientos/m-1", r.url.encodedPath)
        assertEquals("Bearer tok-sent", r.headers["Authorization"])
    }

    @Test
    fun aMissingMovementIsTypedSoTheListCanDropIt() {
        server.enqueue(MockResponse.Builder().code(404).build())

        assertThrows(ReclasificarException.MovementNotFound::class.java) { runBlocking { api().eliminarMovimientoManual("m-1") } }
        assertEquals(emptyList<String>(), expired)
    }

    @Test
    fun deleteMapsSessionAndServerFailures() {
        json(401, """{"message":"x","code":"SESION_INVALIDA"}""")
        assertThrows(SessionExpiredException::class.java) { runBlocking { api().eliminarMovimientoManual("m-1") } }
        assertEquals(listOf("tok-sent"), expired)

        json(500, "{}")
        assertEquals(500, assertThrows(ApiException::class.java) { runBlocking { api().eliminarMovimientoManual("m-1") } }.status)
    }
}
