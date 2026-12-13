package app.mirachbudget.android.features.traspasos

import app.mirachbudget.android.core.formatting.Format
import app.mirachbudget.android.features.detallebucket.DetalleBucketMessages
import app.mirachbudget.android.features.detallebucket.DetalleBucketSamples
import app.mirachbudget.android.features.ingresos.IngresosMessages
import app.mirachbudget.android.features.ingresos.IngresosSamples
import app.mirachbudget.android.features.movimientos.MovimientosMessages
import app.mirachbudget.android.features.traspasos.TraspasosSamples.par
import org.junit.Assert.assertEquals
import org.junit.Test

class TraspasosMessagesTest {
    @Test
    fun theScreenSaysWhatTheSpecQuotes() {
        assertEquals("Confirmar traspaso propio", TraspasosMessages.TITLE)
        assertEquals(
            "Estos movimientos parecen un traspaso entre tus cuentas. Si lo confirmas, no cuentan como ingreso ni gasto.",
            TraspasosMessages.INTRO,
        )
        assertEquals("Confirmar", TraspasosMessages.CONFIRM)
        assertEquals("No es traspaso", TraspasosMessages.NOT_TRANSFER)
        assertEquals("No hay traspasos por confirmar este mes.", TraspasosMessages.EMPTY)
        assertEquals("Traspaso confirmado", TraspasosMessages.CONFIRMED_NOTICE)
        assertEquals("No volveremos a sugerir este par.", TraspasosMessages.DISCARDED_NOTICE)
        assertEquals("Deshacer", TraspasosMessages.UNDO)
    }

    @Test
    fun aCardNamesTheOriginsAndATalkBackUserHearsTheWholePair() {
        assertEquals("Sale de Banco de Chile", TraspasosMessages.leavesFrom(par(1)))
        assertEquals("Llega a BCI", TraspasosMessages.arrivesAt(par(1)))
        assertEquals(
            "Traspaso posible de $250.000. Sale de Banco de Chile: TRASPASO A CUENTA 1, 3 sep. Llega a BCI: ABONO TRASPASO 1, 4 sep.",
            TraspasosMessages.cardLabel(par(1)),
        )
    }

    @Test
    fun theEntryCountsThePairsInTheSingularOrThePlural() {
        assertEquals("Revisar 1 traspaso posible", TraspasosMessages.entry(1))
        assertEquals("Revisar 3 traspasos posibles", TraspasosMessages.entry(3))
    }

    // --- the «Traspaso» mark (S3) and refunds (S4)

    @Test
    fun theMarkIsAWordAndTheSpokenTextSaysItIsOutsideTheTotals() {
        assertEquals("Traspaso", DetalleBucketMessages.TRANSFER_MARK)
        assertEquals("traspaso entre tus cuentas, no cuenta en los totales", DetalleBucketMessages.TRANSFER_SPOKEN)
    }

    @Test
    fun aTransferRowIsAnnouncedInEveryList() {
        val spoken = ". traspaso entre tus cuentas, no cuenta en los totales"
        val bucket = DetalleBucketSamples.cafe.copy(traspaso = true)
        assertEquals("CAFE CENTRAL. Gasto de $4.500. 5 sep. Banco de Chile$spoken", DetalleBucketMessages.rowLabel(bucket))
        assertEquals("CAFE CENTRAL. $4.500. 5 sep$spoken", MovimientosMessages.movementLabel(bucket))
        val ingreso = IngresosSamples.sueldo.copy(traspaso = true)
        assertEquals("SUELDO EMPRESA. Ingreso de $1.650.000. 3 sep. Banco de Chile$spoken", IngresosMessages.rowLabel(ingreso))
    }

    @Test
    fun theOtherMarksStillSpeakAndAnOrdinaryRowStaysPlain() {
        assertEquals("CAFE CENTRAL. Gasto de $4.500. 5 sep. Banco de Chile", DetalleBucketMessages.rowLabel(DetalleBucketSamples.cafe))
        assertEquals(
            "PAGO REPETIDO. Gasto de $7.000. 11 sep. BCI. ignorado, no cuenta en los totales",
            DetalleBucketMessages.rowLabel(DetalleBucketSamples.ignorado),
        )
    }

    @Test
    fun aTransferIsOutsideTheTotalsLikeAnIgnoredOrOverdraftIncome() {
        assertEquals(true, IngresosSamples.sueldo.copy(traspaso = true).outsideTotals)
        assertEquals(false, IngresosSamples.sueldo.outsideTotals)
    }

    @Test
    fun aRefundIsASignedAmountWithTheExistingFormatters() {
        // Movimientos shows the plain signed money; the bucket detail shows spend with its direction (a refund comes in).
        assertEquals("-$5.000", Format.money(-5_000))
        assertEquals("+$5.000", Format.expense(-5_000))
        assertEquals("-$5.000", Format.expense(5_000))
        val refund = DetalleBucketSamples.cafe.copy(monto = -5_000)
        assertEquals("CAFE CENTRAL. Reembolso neto de $5.000. 5 sep. Banco de Chile", DetalleBucketMessages.rowLabel(refund))
        assertEquals("CAFE CENTRAL. -$5.000. 5 sep", MovimientosMessages.movementLabel(refund))
    }
}
