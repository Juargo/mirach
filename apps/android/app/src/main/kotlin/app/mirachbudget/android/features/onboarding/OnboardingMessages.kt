package app.mirachbudget.android.features.onboarding

import app.mirachbudget.android.features.onboarding.OnboardingViewModel.Failure
import app.mirachbudget.android.features.onboarding.OnboardingViewModel.Step

/** The words of the first-use onboarding: the same as the iPhone app, neutral Spanish, "tú". */
object OnboardingMessages {
    const val INCOME_TITLE = "¿Cuánto ganas al mes?"
    const val INCOME_TEXT = "Tu ingreso líquido mensual, en pesos. Lo usamos para calcular cuánto de tu plata va a cada bloque."
    const val INCOME_LABEL = "Ingreso mensual"
    const val INCOME_SKIP = "Prefiero que lo calcule la app"
    const val PROFILE_TITLE = "Elige tu perfil"
    const val PROFILE_TEXT = "Define cuánto de tu ingreso va a Necesidades, Gustos y Ahorro. Puedes cambiarlo cuando quieras en Perfil."
    const val STATEMENT_TITLE = "Sube tu primera cartola"
    const val STATEMENT_TEXT = "Con una cartola de tu banco verás cómo se repartió tu mes."
    const val STATEMENT_UPLOAD = "Subir cartola"
    const val STATEMENT_LATER = "Ahora no"
    const val NEXT = "Continuar"
    const val BACK = "Atrás"

    fun progress(step: Step): String = "Paso ${step.ordinal + 1} de ${Step.entries.size}"

    fun save(failure: Failure): String = when (failure) {
        Failure.Connection -> "Problema de conexión. Revisa tu conexión e inténtalo de nuevo."
        Failure.Server -> "No pudimos guardar tus datos. Inténtalo de nuevo."
    }
}
