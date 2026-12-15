package app.mirachbudget.android.features.ayuda

import app.mirachbudget.android.features.perfil.PerfilMessages
import java.net.URLDecoder
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** S1-S5: the help screen's copy, the support mail and the version label. */
class AyudaTest {
    @Test
    fun perfilRowText() = assertEquals("Ayuda y soporte", AyudaMessages.ENTRY_ROW)

    @Test
    fun versionLabel() = assertEquals("Versión 1.4.0 (15)", AyudaMessages.versionLabel("1.4.0", 15))

    @Test
    fun faqOrderAndTexts() {
        val faq = AyudaMessages.faq
        assertEquals(
            listOf(
                "¿Cómo descargo mi cartola?",
                "¿Qué bancos y archivos son compatibles?",
                "¿Necesito crear una cuenta?",
                "¿Cómo elimino mi cuenta?",
                "¿Qué datos guardan y cómo los protegen?",
            ),
            faq.map { it.question },
        )
        assertEquals(
            listOf(
                null,
                "Trabajamos con cartolas de BancoEstado, Banco de Chile, BCI y Santander, en formato Excel o PDF, y de Itaú en PDF.",
                "No. Puedes usar Mirach sin cuenta y después vincularla con Google desde Perfil, sin perder tus datos.",
                "En Perfil, toca «Eliminar cuenta» y escribe ELIMINAR para confirmar. Se borran tu cuenta y todos tus datos.",
                "Lo detallamos en la Política de privacidad.",
            ),
            faq.map { it.answer },
        )
        assertEquals(
            listOf(FaqAction.OpensGuide, FaqAction.None, FaqAction.None, FaqAction.None, FaqAction.OpensPrivacy),
            faq.map { it.action },
        )
    }

    @Test
    fun deleteAnswerQuotesTheLabelOfTheDeleteRow() {
        assertTrue(AyudaMessages.faq[3].answer!!.contains("«${PerfilMessages.DELETE_ACCOUNT}»"))
    }

    @Test
    fun contactCopy() {
        assertEquals("¿Tienes un problema o una sugerencia? Escríbenos.", AyudaMessages.CONTACT_TEXT)
        assertEquals("Escribir a soporte", AyudaMessages.CONTACT_BUTTON)
        assertEquals(
            "No encontramos una app de correo. Escríbenos a ${SoporteContacto.EMAIL}.",
            AyudaMessages.noMailApp(SoporteContacto.EMAIL),
        )
    }

    @Test
    fun supportAddressIsTheLandingOne() = assertEquals("jorgeretamalaburto@gmail.com", SoporteContacto.EMAIL)

    @Test
    fun mailtoCarriesAddressSubjectAndVersionOnly() {
        val uri = SoporteContacto.mailto("1.4.0", 15)
        assertTrue(uri.startsWith("mailto:${SoporteContacto.EMAIL}?"))
        val params = uri.substringAfter('?').split('&').associate {
            it.substringBefore('=') to URLDecoder.decode(it.substringAfter('='), "UTF-8")
        }
        assertEquals(setOf("subject", "body"), params.keys)
        assertEquals("Soporte Mirach", params["subject"])
        assertEquals("\n\n—\nVersión de la app: 1.4.0 (15) · Android", params["body"])
    }

    @Test
    fun mailtoIsPercentEncodedWithoutRawSeparators() {
        val query = SoporteContacto.mailto("1.4.0", 15).substringAfter('?')
        assertFalse(query.any { it == ' ' || it == '\n' || it == '+' || it == '—' || it == '·' })
        assertTrue(query.contains("subject=Soporte%20Mirach"))
        assertTrue(query.contains("body=%0A%0A%E2%80%94%0AVersi%C3%B3n%20de%20la%20app%3A%201.4.0%20%2815%29%20%C2%B7%20Android"))
    }
}
