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

/** `GET /api/ingresos/mes` through [GeneratedMirachApi] against a fake server. */
class IngresosApiTest {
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

    private fun item(
        id: String = "i1",
        fecha: String = "2026-09-03T12:00:00.000Z",
        monto: String = "1650000",
        origen: String = "Banco de Chile",
        ignorado: Boolean = false,
        sobregiro: Boolean = false,
    ) = """{"id":"$id","fecha":"$fecha","descripcion":"SUELDO EMPRESA","origen":"$origen","monto":"$monto","ignorado":$ignorado,"sobregiro":$sobregiro,"traspaso":false}"""

    private fun body(total: String = "1650000", conteo: Int = 1, items: List<String> = listOf(item())) =
        """{"fechaInicio":"2026-09-01","fechaFin":"2026-09-30","total":"$total","conteo":$conteo,"transacciones":[${items.joinToString(",")}]}"""

    @Test
    fun mapsTheHeaderAndEachIncomeWithExactMoneyAndSendsThePeriodo() = runBlocking<Unit> {
        json(200, body("9007199254740993", 2, listOf(item(monto = "9007199254740993"), item(id = "i2", origen = "Manual"))))

        val mes = api().ingresosMes(Periodo(2026, 9))

        assertEquals(Periodo(2026, 9), mes.periodo)
        assertEquals(9_007_199_254_740_993L, mes.total)
        assertEquals(2, mes.conteo)
        assertEquals(listOf("i1", "i2"), mes.transacciones.map { it.id })
        assertEquals(9_007_199_254_740_993L, mes.transacciones[0].monto)
        assertEquals(Instant.parse("2026-09-03T12:00:00Z"), mes.transacciones[0].fecha)
        assertEquals("SUELDO EMPRESA", mes.transacciones[0].descripcion)
        assertTrue(mes.transacciones[1].isManual)
        val request = checkNotNull(server.takeRequest(5, TimeUnit.SECONDS))
        assertEquals("/api/ingresos/mes?periodo=2026-09", request.url.encodedPath + "?" + request.url.encodedQuery)
    }

    @Test
    fun theIgnoredAndOverdraftFlagsOfEachIncomeAreMapped() = runBlocking<Unit> {
        json(200, body("0", 3, listOf(item(ignorado = true), item(id = "i2", sobregiro = true), item(id = "i3"))))

        val rows = api().ingresosMes(Periodo(2026, 9)).transacciones

        assertEquals(listOf(true, false, false), rows.map { it.ignorado })
        assertEquals(listOf(false, true, false), rows.map { it.sobregiro })
        assertTrue(rows[0].outsideTotals && rows[1].outsideTotals)
        assertFalse(rows[2].outsideTotals)
    }

    @Test
    fun anEmptyMonthHasNoIncomes() = runBlocking<Unit> {
        json(200, body("0", 0, emptyList()))

        val mes = api().ingresosMes(Periodo(2026, 9))

        assertEquals(0L, mes.total)
        assertEquals(emptyList<Ingreso>(), mes.transacciones)
    }

    @Test
    fun rejectsBodiesTheAppCannotTrust() = runBlocking<Unit> {
        json(200, body(total = "12.5"))
        assertThrows(SerializationException::class.java) { runBlocking { api().ingresosMes(Periodo(2026, 9)) } }

        json(200, body(items = listOf(item(monto = "abc"))))
        assertThrows(SerializationException::class.java) { runBlocking { api().ingresosMes(Periodo(2026, 9)) } }

        json(200, body(items = listOf(item(fecha = "03/09/2026"))))
        assertThrows(SerializationException::class.java) { runBlocking { api().ingresosMes(Periodo(2026, 9)) } }
    }

    @Test
    fun aRejectedSessionIsReportedWithTheTokenSent() = runBlocking<Unit> {
        json(401, """{"code":"SESION_INVALIDA"}""")

        assertThrows(SessionExpiredException::class.java) { runBlocking { api().ingresosMes(Periodo(2026, 9)) } }
        assertEquals(listOf("tok-sent"), expired)
    }

    @Test
    fun aRejectedKeyIsNotASessionExpiry() = runBlocking<Unit> {
        json(401, """{"code":"API_KEY_INVALIDA"}""")

        assertThrows(ApiKeyRejectedException::class.java) { runBlocking { api().ingresosMes(Periodo(2026, 9)) } }
        assertEquals(emptyList<String>(), expired)
    }

    @Test
    fun aServerErrorKeepsItsStatus() = runBlocking<Unit> {
        json(503, "{}")

        val error = assertThrows(ApiException::class.java) { runBlocking { api().ingresosMes(Periodo(2026, 9)) } }
        assertEquals(503, error.status)
    }
}
