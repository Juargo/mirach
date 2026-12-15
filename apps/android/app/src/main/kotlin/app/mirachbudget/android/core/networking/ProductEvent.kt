package app.mirachbudget.android.core.networking

/**
 * A product event sent to `POST /api/eventos` (ADR-011 §2). Properties are closed values: never
 * amounts, descriptions or free text.
 */
sealed interface ProductEvent {
    /** «¿Te sirvió este resumen?»: `true` for «Sí». */
    data class SummaryHelpful(val helpful: Boolean) : ProductEvent

    /** A month of the summary was loaded and shown; [withData] is false for the empty month. */
    data class SummaryViewed(val withData: Boolean) : ProductEvent

    /** An onboarding step was shown. */
    data class OnboardingStepShown(val step: Step) : ProductEvent {
        enum class Step { Ingreso, Perfil, Cartola }
    }

    /** The steps of one bank's guide were opened; [bank] is the guide's name, one of the five known banks. */
    data class BankGuideOpened(val bank: String, val origin: Origin) : ProductEvent {
        enum class Origin { Ayuda, SubirCartola }
    }
}

/**
 * Sends [event] and forgets it: there is no queue and a failure (offline, 401, 5xx) is dropped, so
 * an event never changes what the screen shows. Cancellation still propagates.
 */
suspend fun MirachApi.sendEventQuietly(event: ProductEvent) {
    try {
        sendEvent(event)
    } catch (cancelled: kotlinx.coroutines.CancellationException) {
        throw cancelled
    } catch (_: Exception) {
        // The events are optional by design (L5).
    }
}
