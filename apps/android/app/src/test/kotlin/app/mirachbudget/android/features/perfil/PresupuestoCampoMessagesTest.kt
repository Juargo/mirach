package app.mirachbudget.android.features.perfil

import app.mirachbudget.android.features.perfil.PerfilViewModel.Failure
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

class PresupuestoCampoMessagesTest {
    @Test
    fun theCutOffNoticeSaysItChangesEveryMonth() {
        assertEquals("Al cambiarlo, recalculamos todos tus meses con el día de inicio nuevo.", InicioMesMessages.NOTE)
    }

    @Test
    fun eachScreenHasItsEntryRowTitleAndTheSharedConnectionMessage() {
        assertEquals("Ingreso mensual", IngresoMensualMessages.ENTRY_ROW)
        assertEquals("Inicio del mes", InicioMesMessages.ENTRY_ROW)
        assertEquals(PerfilMessages.CONNECTION, IngresoMensualMessages.save(Failure.Connection))
        assertEquals(PerfilMessages.CONNECTION, InicioMesMessages.save(Failure.Connection))
        assertNotEquals(IngresoMensualMessages.save(Failure.Server), InicioMesMessages.save(Failure.Server))
    }

    @Test
    fun theDayIsSpokenWithItsPosition() {
        assertEquals("Día 25", InicioMesMessages.day(25))
    }
}
