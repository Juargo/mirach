package app.mirachbudget.android.features.ingresos

import app.mirachbudget.android.features.ingresos.IngresosSamples.honorarios
import app.mirachbudget.android.features.ingresos.IngresosSamples.mes
import app.mirachbudget.android.features.ingresos.IngresosSamples.sobregiro
import app.mirachbudget.android.features.ingresos.IngresosSamples.sueldo
import org.junit.Assert.assertEquals
import org.junit.Test

class IngresosMessagesTest {
    @Test
    fun countsUseTheSingularForOne() {
        assertEquals("1 movimiento", IngresosMessages.count(1))
        assertEquals("0 movimientos", IngresosMessages.count(0))
        assertEquals("4 movimientos", IngresosMessages.count(4))
    }

    @Test
    fun theRowReadsDescriptionAmountDateAndOrigin() {
        assertEquals("SUELDO EMPRESA. Ingreso de $1.650.000. 3 sep. Banco de Chile", IngresosMessages.rowLabel(sueldo))
    }

    @Test
    fun anIgnoredIncomeSaysItDoesNotCountInTheTotals() {
        assertEquals(
            "SUELDO EMPRESA. Ingreso de $1.650.000. 3 sep. Banco de Chile. ignorado, no cuenta en los totales",
            IngresosMessages.rowLabel(sueldo.copy(ignorado = true)),
        )
    }

    @Test
    fun anOverdraftCreditSaysItDoesNotCountInTheTotals() {
        assertEquals("Sobregiro", IngresosMessages.OVERDRAFT_MARK)
        assertEquals("sobregiro, no cuenta en los totales", IngresosMessages.OVERDRAFT_SPOKEN)
        assertEquals(
            "ABONO SOBREGIRO. Ingreso de $100.000. 12 sep. BCI. sobregiro, no cuenta en los totales",
            IngresosMessages.rowLabel(sobregiro),
        )
        assertEquals(
            true,
            IngresosMessages.rowLabel(sobregiro.copy(ignorado = true))
                .endsWith(". ignorado, no cuenta en los totales. sobregiro, no cuenta en los totales"),
        )
    }

    @Test
    fun theHeaderReadsTotalAndCount() {
        assertEquals("Ingreso. Ingreso de $1.720.000. 2 movimientos", IngresosMessages.headerLabel(mes()))
    }

    @Test
    fun theVisibleCopyIsTheSameAsIos() {
        assertEquals("Ingresos", IngresosMessages.TITLE)
        assertEquals("Cargando ingresos…", IngresosMessages.LOADING)
        assertEquals("Reintentar", IngresosMessages.RETRY)
        assertEquals("Deshacer", IngresosMessages.UNDO)
        assertEquals("Problema de conexión. Revisa tu conexión e inténtalo de nuevo.", IngresosMessages.LOAD_FAILED_CONNECTION)
        assertEquals("No pudimos cargar los ingresos. Inténtalo de nuevo en unos segundos.", IngresosMessages.LOAD_FAILED)
        assertEquals("No hay ingresos registrados para este período.", IngresosMessages.EMPTY_BODY)
        assertEquals("Sin ingresos en septiembre de 2026", IngresosMessages.empty(IngresosSamples.septiembre))
        assertEquals("Ver los ingresos", IngresosMessages.OPEN_HINT)
        assertEquals("Ignorar movimiento", IngresosMessages.ignoreAction(sueldo))
        assertEquals("Volver a contarlo", IngresosMessages.ignoreAction(sueldo.copy(ignorado = true)))
        assertEquals("Eliminar movimiento", IngresosMessages.DELETE)
        assertEquals(true, honorarios.isManual)
        assertEquals(false, sueldo.isManual)
    }
}
