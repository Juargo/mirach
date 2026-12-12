package app.mirachbudget.android.features.registromanual

import app.mirachbudget.android.features.registromanual.RegistroManualViewModel.Campo
import app.mirachbudget.android.features.registromanual.RegistroManualViewModel.Tipo
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class RegistroManualMessagesTest {
    @Test
    fun theWordsOfTheFlowAreTheOnesTheSpecQuotes() {
        assertEquals("Agregar", RegistroManualMessages.ADD_TITLE)
        assertEquals("Subir cartola", RegistroManualMessages.UPLOAD_STATEMENT)
        assertEquals("Registrar a mano", RegistroManualMessages.ENTER_BY_HAND)
        assertEquals("Movimiento guardado", RegistroManualMessages.SAVED)
        assertEquals("Esta función es parte de Mirach Plus.", RegistroManualMessages.PLUS_REQUIRED)
    }

    @Test
    fun everyCodeOfTheContractNamesItsField() {
        val contract = mapOf(
            "FECHA_FUTURA" to Campo.Fecha,
            "DESCRIPCION_VACIA" to Campo.Descripcion,
            "DESCRIPCION_LARGA" to Campo.Descripcion,
            "MONTO_INVALIDO" to Campo.Monto,
            "MONTO_OVERFLOW" to Campo.Monto,
            "SIN_MONTOS" to Campo.Monto,
            "MONTO_NEGATIVO" to Campo.Monto,
            "CATEGORIA_FUERA_DE_CATALOGO" to Campo.Categoria,
            "BUCKET_CATEGORIA_NO_CONCUERDA" to Campo.Categoria,
        )
        contract.forEach { (code, campo) ->
            assertEquals(code, campo, RegistroManualMessages.campoDe(code))
            assertNotNull(code, RegistroManualMessages.fieldError(code))
        }
    }

    @Test
    fun aMalformedBodyAnUnknownCodeOrNoCodeNamesNoField() {
        listOf("BODY_INVALIDO", "OTRO", null).forEach { code ->
            assertNull(RegistroManualMessages.campoDe(code))
            assertNull(RegistroManualMessages.fieldError(code))
        }
    }

    @Test
    fun theDateAndTheAmountShowInTheFormatOfTheApp() {
        assertEquals("11 de diciembre de 2026", RegistroManualMessages.date(LocalDate.of(2026, 12, 11)))
        assertEquals("$4.500", RegistroManualMessages.summaryAmount(4_500))
        assertEquals("Ingreso", RegistroManualMessages.summaryType(Tipo.Ingreso))
    }
}
