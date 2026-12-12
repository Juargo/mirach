package app.mirachbudget.android.core.networking

import java.util.concurrent.TimeUnit
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Before
import org.junit.Test

/** `GET` and `PUT /api/perfil/presupuesto` of [GeneratedMirachApi] against a fake server. */
class PerfilPresupuestoApiTest {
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

    private fun stored(perfil: String) =
        """{"perfil":"$perfil","metas":{"Necesidades":6000,"Deseos":2000,"Ahorro":2000},"diaCorte":1,"ingresoDeclarado":null}"""

    @Test
    fun readingTheProfileMapsEachPredefinedId() = runBlocking<Unit> {
        val ids = mapOf(
            "50_30_20" to PerfilPredefinido.P50_30_20,
            "65_20_15" to PerfilPredefinido.P65_20_15,
            "80_10_10" to PerfilPredefinido.P80_10_10,
            "90_5_5" to PerfilPredefinido.P90_5_5,
        )
        for ((wire, expected) in ids) {
            json(200, stored(wire))

            assertEquals(expected, api().perfilPresupuesto())

            val r = request()
            assertEquals("GET", r.method)
            assertEquals("/api/perfil/presupuesto", r.url.encodedPath)
            assertEquals("Bearer tok-1", r.headers["Authorization"])
        }
    }

    @Test
    fun aCustomProfileMapsToNothingSelected() = runBlocking<Unit> {
        json(200, stored("personalizado"))

        assertNull(api().perfilPresupuesto())
    }

    @Test
    fun savingSendsOnlyThePerfilAndAnswersTheStoredProfile() = runBlocking<Unit> {
        json(200, stored("65_20_15"))

        assertEquals(PerfilPredefinido.P65_20_15, api().cambiarPerfilPresupuesto(PerfilPredefinido.P65_20_15))

        val r = request()
        assertEquals("PUT", r.method)
        assertEquals("/api/perfil/presupuesto", r.url.encodedPath)
        // Exact JSON: an explicit `ingresoDeclarado: null` would clear the stored income.
        assertEquals("""{"perfil":"65_20_15"}""", r.body?.utf8())
        assertEquals("Bearer tok-1", r.headers["Authorization"])
        assertEquals("key-1", r.headers["x-api-key"])
    }

    @Test
    fun aRejectedSaveIsAPlainApiException() {
        json(400, """{"code":"BODY_INVALIDO","message":"x"}""")

        assertEquals(400, assertThrows(ApiException::class.java) { runBlocking { api().cambiarPerfilPresupuesto(PerfilPredefinido.P90_5_5) } }.status)
    }

    @Test
    fun anExpiredSessionWhileSavingGoesThroughTheRelay() {
        json(401, """{"code":"SESION_INVALIDA"}""")

        assertThrows(SessionExpiredException::class.java) { runBlocking { api("tok-sent").cambiarPerfilPresupuesto(PerfilPredefinido.P80_10_10) } }
        assertEquals(listOf("tok-sent"), expired)
    }

    @Test
    fun anExpiredSessionWhileReadingGoesThroughTheRelay() {
        json(401, """{"code":"SESION_INVALIDA"}""")

        assertThrows(SessionExpiredException::class.java) { runBlocking { api("tok-sent").perfilPresupuesto() } }
        assertEquals(listOf("tok-sent"), expired)
    }

    @Test
    fun theHandWrittenServiceDoesNotChangeTheOtherEndpointsOfTheSameClient() = runBlocking<Unit> {
        // Deleting the account is the other hand-declared service built from the same client.
        server.enqueue(MockResponse.Builder().code(204).build())

        api().deleteAccount("ELIMINAR")

        val r = request()
        assertEquals("DELETE", r.method)
        assertEquals("/api/cuenta", r.url.encodedPath)
        assertEquals("""{"confirmacion":"ELIMINAR"}""", r.body?.utf8())
        assertEquals("Bearer tok-1", r.headers["Authorization"])
    }

    // Declared income (onboarding, PER-02)

    private fun storedIncome(ingreso: String) =
        """{"perfil":"50_30_20","metas":{"Necesidades":5000,"Deseos":3000,"Ahorro":2000},"diaCorte":1,"ingresoDeclarado":$ingreso}"""

    @Test
    fun readingTheDeclaredIncomeGivesWholePesosOrNothing() = runBlocking<Unit> {
        json(200, storedIncome("\"1200000\""))
        assertEquals(1_200_000L, api().ingresoDeclarado())
        val r = request()
        assertEquals("GET", r.method)
        assertEquals("/api/perfil/presupuesto", r.url.encodedPath)

        json(200, storedIncome("null"))
        assertNull(api().ingresoDeclarado())
    }

    @Test
    fun aMalformedDeclaredIncomeIsRefusedAndA401GoesThroughTheRelay() {
        json(200, storedIncome("\"12.5\""))
        assertThrows(kotlinx.serialization.SerializationException::class.java) { runBlocking { api().ingresoDeclarado() } }

        json(401, """{"code":"SESION_INVALIDA","message":"x"}""")
        assertThrows(SessionExpiredException::class.java) { runBlocking { api().ingresoDeclarado() } }
        assertEquals(listOf("tok-1"), expired)
    }

    @Test
    fun savingWithAnIncomeSendsItAsADecimalStringNextToThePerfil() = runBlocking<Unit> {
        json(200, stored("65_20_15"))

        assertEquals(PerfilPredefinido.P65_20_15, api().cambiarPerfilPresupuesto(PerfilPredefinido.P65_20_15, 1_200_000L))

        val r = request()
        assertEquals("PUT", r.method)
        assertEquals("/api/perfil/presupuesto", r.url.encodedPath)
        assertEquals("""{"perfil":"65_20_15","ingresoDeclarado":"1200000"}""", r.body?.utf8())
    }
    // Ingreso mensual (48) and Inicio del mes (51): the saved budget travels with the one changed field

    private fun full(perfil: String, dia: Int, ingreso: String) =
        """{"perfil":"$perfil","metas":{"Necesidades":6000,"Deseos":2000,"Ahorro":2000},"diaCorte":$dia,"ingresoDeclarado":$ingreso}"""

    @Test
    fun readingTheSavedBudgetGivesTheProfileTargetsCutOffDayAndIncome() = runBlocking<Unit> {
        json(200, full("65_20_15", 25, "\"1200000\""))

        val saved = api().presupuestoGuardado()

        assertEquals(PerfilPredefinido.P65_20_15, saved.perfil)
        assertEquals(MetasPresupuesto(necesidades = 6000, deseos = 2000, ahorro = 2000), saved.metas)
        assertEquals(25, saved.diaCorte)
        assertEquals(1_200_000L, saved.ingresoDeclarado)
        assertEquals("GET", request().method)
    }

    @Test
    fun aCustomProfileAndNoIncomeReadAsNulls() = runBlocking<Unit> {
        json(200, full("personalizado", 1, "null"))

        val saved = api().presupuestoGuardado()

        assertNull(saved.perfil)
        assertNull(saved.ingresoDeclarado)
    }

    private val saved = PresupuestoGuardado(PerfilPredefinido.P65_20_15, MetasPresupuesto(6000, 2000, 2000), diaCorte = 25, ingresoDeclarado = 900_000L)

    @Test
    fun changingTheIncomeSendsThePerfilAndTheIncomeButNotTheCutOffDay() = runBlocking<Unit> {
        json(200, full("65_20_15", 25, "\"1500000\""))

        val result = api().cambiarPresupuesto(saved, CambioPresupuesto.Ingreso(1_500_000L))

        val r = request()
        assertEquals("PUT", r.method)
        assertEquals("/api/perfil/presupuesto", r.url.encodedPath)
        // No `diaCorte` key: the cut-off day does not change.
        assertEquals("""{"perfil":"65_20_15","ingresoDeclarado":"1500000"}""", r.body?.utf8())
        assertEquals(1_500_000L, result.ingresoDeclarado)
        assertEquals(25, result.diaCorte)
    }

    @Test
    fun changingTheCutOffDaySendsThePerfilAndTheDayButNotTheIncome() = runBlocking<Unit> {
        json(200, full("65_20_15", 10, "\"900000\""))

        val result = api().cambiarPresupuesto(saved, CambioPresupuesto.DiaCorte(10))

        // No `ingresoDeclarado` key, not even null: null would clear the income.
        assertEquals("""{"perfil":"65_20_15","diaCorte":10}""", request().body?.utf8())
        assertEquals(10, result.diaCorte)
    }

    @Test
    fun aCustomProfileTravelsWithItsTargets() = runBlocking<Unit> {
        val custom = saved.copy(perfil = null)
        json(200, full("personalizado", 25, "\"1500000\""))
        api().cambiarPresupuesto(custom, CambioPresupuesto.Ingreso(1_500_000L))
        assertEquals(
            """{"metas":{"Ahorro":2000,"Deseos":2000,"Necesidades":6000},"perfil":"personalizado","ingresoDeclarado":"1500000"}""",
            request().body?.utf8(),
        )

        json(200, full("personalizado", 3, "\"900000\""))
        api().cambiarPresupuesto(custom, CambioPresupuesto.DiaCorte(3))
        assertEquals(
            """{"metas":{"Ahorro":2000,"Deseos":2000,"Necesidades":6000},"perfil":"personalizado","diaCorte":3}""",
            request().body?.utf8(),
        )
    }

    @Test
    fun aRejectedBudgetChangeIsAnApiExceptionAndAnExpiredSessionGoesThroughTheRelay() {
        json(400, """{"code":"BODY_INVALIDO","message":"x"}""")
        assertEquals(400, assertThrows(ApiException::class.java) { runBlocking { api().cambiarPresupuesto(saved, CambioPresupuesto.DiaCorte(30)) } }.status)

        json(401, """{"code":"SESION_INVALIDA"}""")
        assertThrows(SessionExpiredException::class.java) { runBlocking { api("tok-sent").cambiarPresupuesto(saved, CambioPresupuesto.Ingreso(5L)) } }
        assertEquals(listOf("tok-sent"), expired)
    }
}
