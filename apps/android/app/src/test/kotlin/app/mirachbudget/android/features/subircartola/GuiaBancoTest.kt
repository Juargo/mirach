package app.mirachbudget.android.features.subircartola

import app.mirachbudget.android.features.subircartola.SubirCartolaViewModel.Step
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** S4: the per-bank download guide, its copy mirrored with iOS, and its entry on the empty upload screen. */
class GuiaBancoTest {
    @Test
    fun listsTheFiveBanksInOrder() {
        assertEquals(
            listOf("Banco de Chile", "BancoEstado", "BCI", "Santander", "Itaú"),
            GuiaBanco.all.map { it.name },
        )
    }

    @Test
    fun bancoDeChileSteps() = assertSteps(
        "Banco de Chile",
        "Entra a Banco en Línea con tu RUT y clave.",
        "Ve a «Productos» › «Cuentas» › «Consultar» › «Saldos y Movimientos».",
        "Toca el ícono de descarga, arriba a la derecha de la tabla.",
        "Elige «Excel».",
    )

    @Test
    fun bancoEstadoSteps() = assertSteps(
        "BancoEstado",
        "Entra a Banca en Línea con tu RUT y clave.",
        "Ve a «Cuentas» › «Cartola Histórica».",
        "Elige el período y descarga el archivo; si solo aparece PDF, descarga el PDF.",
    )

    @Test
    fun bciSteps() = assertSteps(
        "BCI",
        "Entra a la App Bci con tu clave de internet.",
        "Toca los tres puntos junto a tu cuenta.",
        "Elige «Buscar mi cartola histórica».",
        "Elige el año y el mes, y descárgala.",
    )

    @Test
    fun santanderSteps() = assertSteps(
        "Santander",
        "Entra al sitio privado o a la app con tu RUT y clave.",
        "Busca «Cartola de Cuenta Corriente».",
        "Elige el período y descarga el archivo; si solo aparece PDF, descarga el PDF.",
    )

    @Test
    fun itauSteps() = assertSteps(
        "Itaú",
        "Entra a Banco en Línea de itau.cl con tu RUT y clave.",
        "Busca «Cartola histórica».",
        "Elige «Cuenta corriente» y el período.",
        "Descarga el PDF.",
    )

    @Test
    fun theLinkIsOfferedOnlyOnTheEmptyUploadScreen() {
        assertEquals("¿Cómo descargo mi cartola?", SubirCartolaMessages.GUIDE_LINK)
        assertTrue(SubirCartolaDisplay.offersBankGuide(Step.Inicial(null)))
        assertTrue(SubirCartolaDisplay.offersBankGuide(Step.Inicial("Algo falló")))
        assertFalse(SubirCartolaDisplay.offersBankGuide(Step.Preparando))
        assertFalse(SubirCartolaDisplay.offersBankGuide(Step.Previsualizando))
        assertFalse(SubirCartolaDisplay.offersBankGuide(Step.Subiendo))
    }

    private fun assertSteps(bank: String, vararg steps: String) {
        assertEquals(steps.toList(), GuiaBanco.all.single { it.name == bank }.steps)
    }
}
