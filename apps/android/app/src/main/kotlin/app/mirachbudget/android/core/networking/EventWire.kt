package app.mirachbudget.android.core.networking

import app.mirachbudget.android.core.api.generated.infrastructure.Serializer
import app.mirachbudget.android.core.api.generated.models.EventoGuiaBancoAbierta
import app.mirachbudget.android.core.api.generated.models.EventoGuiaBancoAbiertaPropiedades
import app.mirachbudget.android.core.api.generated.models.EventoOnboardingPaso
import app.mirachbudget.android.core.api.generated.models.EventoOnboardingPasoPropiedades
import app.mirachbudget.android.core.api.generated.models.EventoRespuestaTeSirvio
import app.mirachbudget.android.core.api.generated.models.EventoRespuestaTeSirvioPropiedades
import app.mirachbudget.android.core.api.generated.models.EventoResumenVisto
import app.mirachbudget.android.core.api.generated.models.EventoResumenVistoPropiedades
import java.time.OffsetDateTime
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.jsonObject

/**
 * The generated item of the batch (`EventoApp`) is a plain [JsonObject] (see `--schema-mappings` in
 * `scripts/generate-api.sh`): each event is built as its generated class, then encoded with the
 * generated client's own `Json`, so the shape is the contract's.
 */
internal fun ProductEvent.toWire(occurredAt: OffsetDateTime): JsonObject {
    val json = Serializer.kotlinxSerializationJson
    return when (this) {
        is ProductEvent.SummaryHelpful -> json.encodeToJsonElement(
            EventoRespuestaTeSirvio(
                nombre = EventoRespuestaTeSirvio.Nombre.respuesta_te_sirvio,
                ocurridoEn = occurredAt,
                propiedades = EventoRespuestaTeSirvioPropiedades(
                    if (helpful) EventoRespuestaTeSirvioPropiedades.Respuesta.si else EventoRespuestaTeSirvioPropiedades.Respuesta.no,
                ),
            ),
        ).jsonObject
        is ProductEvent.SummaryViewed -> json.encodeToJsonElement(
            EventoResumenVisto(
                nombre = EventoResumenVisto.Nombre.resumen_visto,
                ocurridoEn = occurredAt,
                propiedades = EventoResumenVistoPropiedades(conDatos = withData),
            ),
        ).jsonObject
        is ProductEvent.OnboardingStepShown -> json.encodeToJsonElement(
            EventoOnboardingPaso(
                nombre = EventoOnboardingPaso.Nombre.onboarding_paso,
                ocurridoEn = occurredAt,
                propiedades = EventoOnboardingPasoPropiedades(
                    when (step) {
                        ProductEvent.OnboardingStepShown.Step.Ingreso -> EventoOnboardingPasoPropiedades.Paso.ingreso
                        ProductEvent.OnboardingStepShown.Step.Perfil -> EventoOnboardingPasoPropiedades.Paso.perfil
                        ProductEvent.OnboardingStepShown.Step.Cartola -> EventoOnboardingPasoPropiedades.Paso.cartola
                    },
                ),
            ),
        ).jsonObject
        is ProductEvent.BankGuideOpened -> json.encodeToJsonElement(
            EventoGuiaBancoAbierta(
                nombre = EventoGuiaBancoAbierta.Nombre.guia_banco_abierta,
                ocurridoEn = occurredAt,
                propiedades = EventoGuiaBancoAbiertaPropiedades(
                    banco = requireNotNull(EventoGuiaBancoAbiertaPropiedades.Banco.entries.firstOrNull { it.value == bank }) {
                        "Unknown bank guide: $bank"
                    },
                    origen = when (origin) {
                        ProductEvent.BankGuideOpened.Origin.Ayuda -> EventoGuiaBancoAbiertaPropiedades.Origen.ayuda
                        ProductEvent.BankGuideOpened.Origin.SubirCartola -> EventoGuiaBancoAbiertaPropiedades.Origen.subir_cartola
                    },
                ),
            ),
        ).jsonObject
    }
}
