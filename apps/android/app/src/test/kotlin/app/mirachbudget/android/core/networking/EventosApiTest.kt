package app.mirachbudget.android.core.networking

import java.util.concurrent.TimeUnit
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Before
import org.junit.Test

/** `POST /api/eventos` of [GeneratedMirachApi]: the JSON of each product event, against a fake server. */
class EventosApiTest {
    private val server = MockWebServer()
    private val expired = mutableListOf<String>()

    @Before
    fun setUp() = server.start()

    @After
    fun tearDown() = server.close()

    private fun api(): MirachApi = MirachApiFactory.create(
        baseUrl = server.url("/").toString(),
        apiKey = "key-1",
        tokenProvider = { "tok-1" },
        onSessionExpired = { expired += it },
    )

    private fun reply(code: Int, body: String = "{}") =
        server.enqueue(MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build())

    /** Sends [event] and returns the single event of the posted batch. */
    private fun posted(event: ProductEvent): JsonObject = runBlocking {
        reply(201)
        api().sendEvent(event)
        val request = checkNotNull(server.takeRequest(5, TimeUnit.SECONDS)) { "no request" }
        assertEquals("POST", request.method)
        assertEquals("/api/eventos", request.url.encodedPath)
        assertEquals("Bearer tok-1", request.headers["Authorization"])
        val body = Json.parseToJsonElement(request.body!!.utf8()).jsonObject
        assertEquals(setOf("eventos"), body.keys)
        body.getValue("eventos").jsonArray.single().jsonObject
    }

    private fun assertEnvelope(wire: JsonObject, nombre: String) {
        assertEquals(setOf("nombre", "ocurridoEn", "propiedades"), wire.keys)
        assertEquals(nombre, wire.getValue("nombre").jsonPrimitive.content)
        // ISO-8601 with an offset, as the API's `z.iso.datetime({offset: true})` requires.
        java.time.OffsetDateTime.parse(wire.getValue("ocurridoEn").jsonPrimitive.content)
    }

    private fun props(wire: JsonObject): Map<String, String> =
        wire.getValue("propiedades").jsonObject.mapValues { it.value.jsonPrimitive.content }

    @Test
    fun theTeSirvioAnswerKeepsItsWireShape() {
        val wire = posted(ProductEvent.SummaryHelpful(true))
        assertEnvelope(wire, "respuesta_te_sirvio")
        assertEquals(mapOf("respuesta" to "si"), props(wire))
        assertEquals(mapOf("respuesta" to "no"), props(posted(ProductEvent.SummaryHelpful(false))))
    }

    @Test
    fun summaryViewedCarriesConDatos() {
        val wire = posted(ProductEvent.SummaryViewed(withData = true))
        assertEnvelope(wire, "resumen_visto")
        assertEquals(mapOf("conDatos" to "true"), props(wire))
        assertEquals(mapOf("conDatos" to "false"), props(posted(ProductEvent.SummaryViewed(withData = false))))
    }

    @Test
    fun onboardingStepCarriesPaso() {
        val wire = posted(ProductEvent.OnboardingStepShown(ProductEvent.OnboardingStepShown.Step.Ingreso))
        assertEnvelope(wire, "onboarding_paso")
        assertEquals(mapOf("paso" to "ingreso"), props(wire))
        assertEquals(mapOf("paso" to "perfil"), props(posted(ProductEvent.OnboardingStepShown(ProductEvent.OnboardingStepShown.Step.Perfil))))
        assertEquals(mapOf("paso" to "cartola"), props(posted(ProductEvent.OnboardingStepShown(ProductEvent.OnboardingStepShown.Step.Cartola))))
    }

    @Test
    fun bankGuideCarriesBancoAndOrigen() {
        val wire = posted(ProductEvent.BankGuideOpened("Banco de Chile", ProductEvent.BankGuideOpened.Origin.Ayuda))
        assertEnvelope(wire, "guia_banco_abierta")
        assertEquals(mapOf("banco" to "Banco de Chile", "origen" to "ayuda"), props(wire))
        assertEquals(
            mapOf("banco" to "Itaú", "origen" to "subir_cartola"),
            props(posted(ProductEvent.BankGuideOpened("Itaú", ProductEvent.BankGuideOpened.Origin.SubirCartola))),
        )
    }

    @Test
    fun everyGuideBankIsAKnownWireBank() {
        for (bank in listOf("Banco de Chile", "BancoEstado", "BCI", "Santander", "Itaú")) {
            assertEquals(bank, props(posted(ProductEvent.BankGuideOpened(bank, ProductEvent.BankGuideOpened.Origin.Ayuda)))["banco"])
        }
    }

    @Test
    fun aNon2xxIsAnApiExceptionAnd401SignsOut() = runBlocking<Unit> {
        reply(503)
        assertThrows(ApiException::class.java) { runBlocking { api().sendEvent(ProductEvent.SummaryViewed(true)) } }

        reply(401, """{"code":"SESION_INVALIDA"}""")
        assertThrows(SessionExpiredException::class.java) { runBlocking { api().sendEvent(ProductEvent.SummaryViewed(true)) } }
        assertEquals(listOf("tok-1"), expired)
    }
}
