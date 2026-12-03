package app.mirachbudget.android.core.networking

import java.time.Instant
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.SerializationException
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Before
import org.junit.Test

/** `GET /api/plan` of [GeneratedMirachApi] against a fake server. */
class PlanApiTest {
    private val server = MockWebServer()
    private val expired = mutableListOf<String>()

    @Before
    fun setUp() = server.start()

    @After
    fun tearDown() = server.close()

    private fun api(token: String? = "tok-1"): MirachApi = MirachApiFactory.create(
        baseUrl = server.url("/").toString(),
        apiKey = "key-1",
        tokenProvider = { token },
        onSessionExpired = { expired += it },
    )

    private fun json(code: Int, body: String) =
        server.enqueue(MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build())

    private fun request() = checkNotNull(server.takeRequest(5, TimeUnit.SECONDS)) { "no request" }

    private fun plan(
        plan: String = "plus",
        origen: String? = null,
        venceEn: String? = null,
        renueva: Boolean = false,
        producto: String? = null,
        tienda: String? = null,
        prueba: String = "null",
        fundador: String = "null",
    ): String {
        fun text(value: String?) = value?.let { "\"$it\"" } ?: "null"
        return """{"plan":"$plan","origen":${text(origen)},"venceEn":${text(venceEn)},"renueva":$renueva,""" +
            """"producto":${text(producto)},"tienda":${text(tienda)},"prueba":$prueba,"fundador":$fundador}"""
    }

    @Test
    fun aStoreSubscriptionIsReadWithItsRenewalAndStore() = runBlocking<Unit> {
        json(
            200,
            plan(
                origen = "suscripcion",
                venceEn = "2027-01-15T12:00:00.000Z",
                renueva = true,
                producto = "plus_mensual",
                tienda = "play_store",
                fundador = """{"cuposTotales":100,"cuposDisponibles":37}""",
            ),
        )

        assertEquals(
            PlanCuenta(
                esPlus = true,
                origen = PlanCuenta.Origen.Suscripcion,
                venceEn = Instant.parse("2027-01-15T12:00:00Z"),
                renueva = true,
                producto = "plus_mensual",
                tienda = PlanCuenta.Tienda.PlayStore,
                prueba = null,
                fundador = PlanCuenta.Fundador(cuposTotales = 100, cuposDisponibles = 37),
            ),
            api().plan(),
        )

        val r = request()
        assertEquals("GET", r.method)
        assertEquals("/api/plan", r.url.encodedPath)
        assertEquals("Bearer tok-1", r.headers["Authorization"])
        assertEquals("key-1", r.headers["x-api-key"])
    }

    @Test
    fun theFreePlanAfterATrialCarriesTheEndedTrial() = runBlocking<Unit> {
        json(200, plan(plan = "gratis", prueba = """{"venceEn":"2026-12-15T03:00:00.000Z","vigente":false,"avisoDiasRestantes":null}"""))

        assertEquals(
            PlanCuenta(
                esPlus = false,
                origen = null,
                venceEn = null,
                renueva = false,
                producto = null,
                tienda = null,
                prueba = PlanCuenta.Prueba(venceEn = Instant.parse("2026-12-15T03:00:00Z"), vigente = false, avisoDiasRestantes = null),
                fundador = null,
            ),
            api().plan(),
        )
    }

    @Test
    fun aTrialInsideItsNoticePeriodCarriesTheDaysLeft() = runBlocking<Unit> {
        json(
            200,
            plan(
                origen = "prueba",
                venceEn = "2026-12-15T03:00:00.000Z",
                prueba = """{"venceEn":"2026-12-15T03:00:00.000Z","vigente":true,"avisoDiasRestantes":3}""",
            ),
        )

        val plan = api().plan()

        assertEquals(PlanCuenta.Origen.Prueba, plan.origen)
        assertEquals(PlanCuenta.Prueba(Instant.parse("2026-12-15T03:00:00Z"), vigente = true, avisoDiasRestantes = 3), plan.prueba)
    }

    @Test
    fun everyOriginAndStoreOfTheContractIsMapped() = runBlocking<Unit> {
        val origins = mapOf(
            "suscripcion" to PlanCuenta.Origen.Suscripcion,
            "prueba" to PlanCuenta.Origen.Prueba,
            "tester_vitalicio" to PlanCuenta.Origen.TesterVitalicio,
            "fundador" to PlanCuenta.Origen.Fundador,
            "lanzamiento" to PlanCuenta.Origen.Lanzamiento,
        )
        for ((wire, expected) in origins) {
            json(200, plan(origen = wire))
            assertEquals(expected, api().plan().origen)
        }
        val stores = mapOf("app_store" to PlanCuenta.Tienda.AppStore, "play_store" to PlanCuenta.Tienda.PlayStore)
        for ((wire, expected) in stores) {
            json(200, plan(origen = "suscripcion", tienda = wire))
            assertEquals(expected, api().plan().tienda)
        }
    }

    @Test
    fun aDateThatIsNotAnInstantIsADecodingFailure() {
        json(200, plan(origen = "prueba", venceEn = "mañana"))

        assertThrows(SerializationException::class.java) { runBlocking { api().plan() } }
    }

    @Test
    fun anExpiredSessionGoesThroughTheRelay() {
        json(401, """{"code":"SESION_INVALIDA","message":"x"}""")

        assertThrows(SessionExpiredException::class.java) { runBlocking { api().plan() } }
        assertEquals(listOf("tok-1"), expired)
    }

    @Test
    fun anyOtherStatusIsAPlainApiException() {
        json(503, """{"message":"x"}""")

        assertEquals(503, assertThrows(ApiException::class.java) { runBlocking { api().plan() } }.status)
    }
}
