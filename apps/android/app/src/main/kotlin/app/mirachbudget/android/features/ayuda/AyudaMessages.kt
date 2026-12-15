package app.mirachbudget.android.features.ayuda

import app.mirachbudget.android.features.perfil.PerfilMessages
import java.net.URLEncoder

/** What a FAQ entry does besides showing its answer. */
enum class FaqAction { None, OpensGuide, OpensPrivacy }

/** A question; [answer] is `null` when tapping it opens the per-bank guide instead. */
data class FaqItem(val question: String, val answer: String?, val action: FaqAction)

/** The words of the help screen: neutral Spanish, "tú", identical to the iPhone app except the provider. */
object AyudaMessages {
    const val ENTRY_ROW = "Ayuda y soporte"
    const val TITLE = "Ayuda y soporte"
    const val FAQ_TITLE = "Preguntas frecuentes"
    const val CONTACT_TITLE = "Contacto"
    const val CONTACT_TEXT = "¿Tienes un problema o una sugerencia? Escríbenos."
    const val CONTACT_BUTTON = "Escribir a soporte"
    const val PRIVACY_LINK = "Política de privacidad"

    val faq: List<FaqItem> = listOf(
        FaqItem("¿Cómo descargo mi cartola?", null, FaqAction.OpensGuide),
        FaqItem(
            "¿Qué bancos y archivos son compatibles?",
            "Trabajamos con cartolas de BancoEstado, Banco de Chile, BCI y Santander, en formato Excel o PDF, y de Itaú en PDF.",
            FaqAction.None,
        ),
        FaqItem(
            "¿Necesito crear una cuenta?",
            "No. Puedes usar Mirach sin cuenta y después vincularla con Google desde Perfil, sin perder tus datos.",
            FaqAction.None,
        ),
        FaqItem(
            "¿Cómo elimino mi cuenta?",
            "En Perfil, toca «${PerfilMessages.DELETE_ACCOUNT}» y escribe ELIMINAR para confirmar. Se borran tu cuenta y todos tus datos.",
            FaqAction.None,
        ),
        FaqItem("¿Qué datos guardan y cómo los protegen?", "Lo detallamos en la $PRIVACY_LINK.", FaqAction.OpensPrivacy),
    )

    fun versionLabel(name: String, code: Int): String = "Versión $name ($code)"

    fun noMailApp(address: String): String = "No encontramos una app de correo. Escríbenos a $address."
}

/** The support contact (SOP-01): the address is the landing's `CONTACT.email`. */
object SoporteContacto {
    const val EMAIL = "jorgeretamalaburto@gmail.com"
    const val SUBJECT = "Soporte Mirach"

    /** A `mailto:` carrying the subject and the app version, and nothing about the account. */
    fun mailto(versionName: String, versionCode: Int): String {
        val body = "\n\n—\nVersión de la app: $versionName ($versionCode) · Android"
        return "mailto:$EMAIL?subject=${encode(SUBJECT)}&body=${encode(body)}"
    }

    // URLEncoder is form encoding: a space is "+", which a mail app would show literally.
    private fun encode(text: String) = URLEncoder.encode(text, "UTF-8").replace("+", "%20")
}
