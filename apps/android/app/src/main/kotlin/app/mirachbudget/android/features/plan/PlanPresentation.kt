package app.mirachbudget.android.features.plan

import app.mirachbudget.android.core.formatting.Format
import app.mirachbudget.android.core.networking.PlanCuenta
import app.mirachbudget.android.core.networking.PlanCuenta.Origen
import app.mirachbudget.android.core.networking.PlanCuenta.Tienda
import java.time.ZoneId

/** What "Perfil" says about the plan (PLA-04, PLA-09): neutral Spanish, "tú", identical to the iPhone app. */
data class PlanEstado(
    val titulo: String,
    /** `null` when there is nothing to add to the title. */
    val detalle: String?,
) {
    companion object {
        const val SECTION_TITLE = "Plan"

        fun of(plan: PlanCuenta, zone: ZoneId = ZoneId.systemDefault()): PlanEstado {
            if (!plan.esPlus) {
                // PLA-09: after the trial the app explains the move to the free plan; nothing is deleted.
                val trialEnded = plan.prueba?.vigente == false
                return PlanEstado("Plan gratis", if (trialEnded) "Tu prueba Plus terminó. Tus datos siguen guardados." else null)
            }
            return PlanEstado("Mirach Plus", detalle(plan, zone))
        }

        /** PLA-09: the home screen notice, only inside the notice period the API computes. */
        fun avisoFinDePrueba(plan: PlanCuenta): String? {
            val dias = plan.prueba?.avisoDiasRestantes ?: return null
            return "Tu prueba Plus termina en $dias ${if (dias == 1) "día" else "días"}"
        }

        private fun detalle(plan: PlanCuenta, zone: ZoneId): String? {
            val fecha = plan.venceEn?.let { Format.dayMonthYear(it, zone) }
            return when (plan.origen) {
                Origen.Lanzamiento -> "Plus gratis durante el lanzamiento."
                Origen.Fundador, Origen.TesterVitalicio -> "Plus de por vida."
                Origen.Prueba -> fecha?.let { "Prueba gratis hasta el $it." }
                Origen.Suscripcion -> when {
                    fecha == null -> null
                    !plan.renueva -> "Termina el $fecha y no se renovará."
                    // PLA-04: a subscription is cancelled in the store that bills it.
                    else -> when (plan.tienda) {
                        Tienda.PlayStore -> "Se renueva el $fecha. Puedes cancelar en Google Play, en Suscripciones."
                        Tienda.AppStore -> "Se renueva el $fecha. Puedes cancelar en Ajustes de tu iPhone, en Suscripciones."
                        null -> "Se renueva el $fecha."
                    }
                }
                null -> null
            }
        }
    }
}
