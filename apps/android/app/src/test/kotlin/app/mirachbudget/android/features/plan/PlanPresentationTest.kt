package app.mirachbudget.android.features.plan

import app.mirachbudget.android.core.networking.PlanCuenta
import app.mirachbudget.android.core.networking.PlanCuenta.Origen
import app.mirachbudget.android.core.networking.PlanCuenta.Tienda
import java.time.Instant
import java.time.ZoneId
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PlanPresentationTest {
    private val santiago = ZoneId.of("America/Santiago")

    private fun plan(
        esPlus: Boolean = true,
        origen: Origen? = null,
        venceEn: String? = null,
        renueva: Boolean = false,
        tienda: Tienda? = null,
        prueba: PlanCuenta.Prueba? = null,
    ) = PlanCuenta(
        esPlus = esPlus,
        origen = origen,
        venceEn = venceEn?.let(Instant::parse),
        renueva = renueva,
        producto = null,
        tienda = tienda,
        prueba = prueba,
        fundador = null,
    )

    private fun prueba(vigente: Boolean, aviso: Int? = null) =
        PlanCuenta.Prueba(venceEn = Instant.parse("2026-12-15T15:00:00Z"), vigente = vigente, avisoDiasRestantes = aviso)

    private fun estado(plan: PlanCuenta) = PlanEstado.of(plan, santiago)

    @Test
    fun theSectionIsTitledPlan() {
        assertEquals("Plan", PlanEstado.SECTION_TITLE)
    }

    @Test
    fun theFreePlanHasNothingToAdd() {
        assertEquals(PlanEstado("Plan gratis", null), estado(plan(esPlus = false)))
    }

    @Test
    fun theFreePlanAfterTheTrialSaysTheDataIsKept() {
        assertEquals(
            PlanEstado("Plan gratis", "Tu prueba Plus terminó. Tus datos siguen guardados."),
            estado(plan(esPlus = false, prueba = prueba(vigente = false))),
        )
    }

    @Test
    fun plusWhileBillingIsOffIsFreeDuringTheLaunch() {
        assertEquals(PlanEstado("Mirach Plus", "Plus gratis durante el lanzamiento."), estado(plan(origen = Origen.Lanzamiento)))
    }

    @Test
    fun aLifetimeGrantNeverExpires() {
        assertEquals(PlanEstado("Mirach Plus", "Plus de por vida."), estado(plan(origen = Origen.Fundador)))
        assertEquals(PlanEstado("Mirach Plus", "Plus de por vida."), estado(plan(origen = Origen.TesterVitalicio)))
    }

    @Test
    fun theTrialSaysWhenItEnds() {
        assertEquals(
            PlanEstado("Mirach Plus", "Prueba gratis hasta el 15 dic 2026."),
            estado(plan(origen = Origen.Prueba, venceEn = "2026-12-15T15:00:00Z", prueba = prueba(vigente = true))),
        )
    }

    @Test
    fun aRenewingSubscriptionSaysWhereToCancelIt() {
        val vence = "2027-01-15T15:00:00Z"
        assertEquals(
            PlanEstado("Mirach Plus", "Se renueva el 15 ene 2027. Puedes cancelar en Google Play, en Suscripciones."),
            estado(plan(origen = Origen.Suscripcion, venceEn = vence, renueva = true, tienda = Tienda.PlayStore)),
        )
        assertEquals(
            PlanEstado("Mirach Plus", "Se renueva el 15 ene 2027. Puedes cancelar en Ajustes de tu iPhone, en Suscripciones."),
            estado(plan(origen = Origen.Suscripcion, venceEn = vence, renueva = true, tienda = Tienda.AppStore)),
        )
        assertEquals(
            PlanEstado("Mirach Plus", "Se renueva el 15 ene 2027."),
            estado(plan(origen = Origen.Suscripcion, venceEn = vence, renueva = true)),
        )
    }

    @Test
    fun aCancelledSubscriptionSaysWhenItEnds() {
        assertEquals(
            PlanEstado("Mirach Plus", "Termina el 15 ene 2027 y no se renovará."),
            estado(plan(origen = Origen.Suscripcion, venceEn = "2027-01-15T15:00:00Z", tienda = Tienda.PlayStore)),
        )
    }

    @Test
    fun theDateIsReadInThePersonsTimeZone() {
        // 02:00 UTC on the 16th is still the 15th in Chile.
        assertEquals(
            "Prueba gratis hasta el 15 dic 2026.",
            estado(plan(origen = Origen.Prueba, venceEn = "2026-12-16T02:00:00Z")).detalle,
        )
    }

    @Test
    fun plusWithoutADateOrAnOriginHasNoDetail() {
        assertEquals(PlanEstado("Mirach Plus", null), estado(plan(origen = Origen.Suscripcion, renueva = true)))
        assertEquals(PlanEstado("Mirach Plus", null), estado(plan(origen = Origen.Prueba)))
        assertEquals(PlanEstado("Mirach Plus", null), estado(plan(origen = null)))
    }

    // --- PLA-09

    @Test
    fun theNoticeCountsTheDaysTheApiComputed() {
        assertEquals("Tu prueba Plus termina en 3 días", PlanEstado.avisoFinDePrueba(plan(origen = Origen.Prueba, prueba = prueba(true, aviso = 3))))
        assertEquals("Tu prueba Plus termina en 1 día", PlanEstado.avisoFinDePrueba(plan(origen = Origen.Prueba, prueba = prueba(true, aviso = 1))))
        assertEquals("Tu prueba Plus termina en 0 días", PlanEstado.avisoFinDePrueba(plan(origen = Origen.Prueba, prueba = prueba(true, aviso = 0))))
    }

    @Test
    fun thereIsNoNoticeOutsideTheNoticePeriodOrWithoutATrial() {
        assertNull(PlanEstado.avisoFinDePrueba(plan(origen = Origen.Prueba, prueba = prueba(true))))
        assertNull(PlanEstado.avisoFinDePrueba(plan(origen = Origen.Lanzamiento)))
        assertNull(PlanEstado.avisoFinDePrueba(plan(esPlus = false, prueba = prueba(false))))
    }
}
