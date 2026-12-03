package app.mirachbudget.android.core.networking

import app.mirachbudget.android.core.api.generated.models.PlanResponse
import java.time.Instant
import java.time.format.DateTimeParseException
import kotlinx.serialization.SerializationException

/** The plan of the signed-in account, as `GET /api/plan` decides it. The app never computes it. */
data class PlanCuenta(
    val esPlus: Boolean,
    /** `null` on the free plan. */
    val origen: Origen?,
    /** When Plus ends or renews; `null` on the free plan and when Plus never expires. */
    val venceEn: Instant?,
    /** `true` only when a store subscription will be charged again at [venceEn]. */
    val renueva: Boolean,
    val producto: String?,
    val tienda: Tienda?,
    /** `null` while billing is not turned on, and when the account has no trial. */
    val prueba: Prueba?,
    /** `null` when the Fundador plan is not on sale. */
    val fundador: Fundador?,
) {
    /** Where Plus comes from. */
    enum class Origen {
        Suscripcion,
        Prueba,
        TesterVitalicio,
        Fundador,

        /** Billing is not turned on yet and every account has Plus. */
        Lanzamiento,
    }

    /** The store that bills the subscription, where the person cancels it. */
    enum class Tienda { AppStore, PlayStore }

    data class Prueba(
        val venceEn: Instant,
        /** `false` once the trial ended. */
        val vigente: Boolean,
        /** Days left, only inside the notice period of a trial that is what gives Plus. */
        val avisoDiasRestantes: Int?,
    )

    data class Fundador(val cuposTotales: Int, val cuposDisponibles: Int)
}

internal fun PlanResponse.toPlanCuenta(): PlanCuenta = PlanCuenta(
    esPlus = plan == PlanResponse.Plan.plus,
    origen = origen?.toOrigen(),
    venceEn = venceEn?.let(::instant),
    renueva = renueva,
    producto = producto,
    tienda = tienda?.toTienda(),
    prueba = prueba?.let {
        PlanCuenta.Prueba(venceEn = instant(it.venceEn), vigente = it.vigente, avisoDiasRestantes = it.avisoDiasRestantes)
    },
    fundador = fundador?.let { PlanCuenta.Fundador(cuposTotales = it.cuposTotales, cuposDisponibles = it.cuposDisponibles) },
)

private fun PlanResponse.Origen.toOrigen(): PlanCuenta.Origen = when (this) {
    PlanResponse.Origen.suscripcion -> PlanCuenta.Origen.Suscripcion
    PlanResponse.Origen.prueba -> PlanCuenta.Origen.Prueba
    PlanResponse.Origen.tester_vitalicio -> PlanCuenta.Origen.TesterVitalicio
    PlanResponse.Origen.fundador -> PlanCuenta.Origen.Fundador
    PlanResponse.Origen.lanzamiento -> PlanCuenta.Origen.Lanzamiento
}

private fun PlanResponse.Tienda.toTienda(): PlanCuenta.Tienda = when (this) {
    PlanResponse.Tienda.app_store -> PlanCuenta.Tienda.AppStore
    PlanResponse.Tienda.play_store -> PlanCuenta.Tienda.PlayStore
}

private fun instant(text: String): Instant = try {
    Instant.parse(text)
} catch (e: DateTimeParseException) {
    throw SerializationException("venceEn is not an ISO 8601 instant", e)
}
