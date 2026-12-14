import Foundation
import Testing
@testable import Mirach

struct CartolasSubidasPresentationTests {
    private let processed = SampleData.cartolas[0]
    private let failed = SampleData.cartolas[1]
    private let single = SampleData.cartolas[2]

    @Test func anUnresolvedBankReadsAsNotIdentified() {
        #expect(CartolasPresentation.banco(failed) == "Banco no identificado")
        #expect(CartolasPresentation.banco(processed) == "Banco de Chile")
    }

    @Test func theStatusIsAWordNeverOnlyAColor() {
        #expect(CartolasPresentation.estado(processed) == "Procesada")
        #expect(CartolasPresentation.estado(failed) == "Fallida")
    }

    @Test func countsMovementsInTheSingularToo() {
        #expect(CartolasPresentation.movimientos(processed) == "37 movimientos")
        #expect(CartolasPresentation.movimientos(single) == "1 movimiento")
        #expect(CartolasPresentation.movimientos(failed) == nil, "a failed import has no movements to count")
    }

    @Test func confirmationNamesTheConsequenceOfDeletingAProcessedImport() {
        #expect(
            CartolasPresentation.confirmation(processed)
                == "Se eliminarán 37 movimientos de Banco de Chile (3 oct). Esta acción no se puede deshacer."
        )
        #expect(
            CartolasPresentation.confirmation(single)
                == "Se eliminará 1 movimiento de BancoEstado (2 sep). Esta acción no se puede deshacer."
        )
    }

    @Test func confirmationForAFailedImportDoesNotPromiseMovements() {
        #expect(
            CartolasPresentation.confirmation(failed)
                == "Se eliminará esta cartola fallida de Banco no identificado (2 oct)."
        )
    }

    @Test func voiceOverReadsBankFileDateStatusAndCountOrReason() {
        #expect(
            CartolasPresentation.rowLabel(processed)
                == "Banco de Chile. cartola-septiembre.xlsx. 3 oct. Procesada. 37 movimientos"
        )
        #expect(
            CartolasPresentation.rowLabel(failed)
                == "Banco no identificado. estado-de-cuenta.pdf. 2 oct. Fallida. "
                + "Motivo: No se reconoció el formato del archivo"
        )
    }

    @Test func aFailedImportWithoutAReasonStillReadsAsFailed() {
        let bare = CartolaSubida(
            id: "g-9", banco: nil, nombreArchivo: "x.pdf", estado: .fallida, motivoFallo: nil,
            fecha: failed.fecha, totalTransacciones: 0
        )
        #expect(CartolasPresentation.rowLabel(bare) == "Banco no identificado. x.pdf. 2 oct. Fallida")
    }
}

struct CartolaDetallePresentationTests {
    private let day1 = Date(timeIntervalSince1970: 1_788_307_200)
    private let day2 = Date(timeIntervalSince1970: 1_790_985_600)

    @Test func thePeriodIsTwoShortDatesOrOneWhenTheyAreEqual() {
        #expect(CartolasPresentation.periodo(ResumenCartola(desde: day1, hasta: day2, totalCargos: 0, totalAbonos: 0)) == "2 sep – 3 oct")
        #expect(CartolasPresentation.periodo(ResumenCartola(desde: day2, hasta: day2, totalCargos: 0, totalAbonos: 0)) == "3 oct")
        #expect(CartolasPresentation.periodo(ResumenCartola(desde: nil, hasta: nil, totalCargos: 0, totalAbonos: 0)) == nil)
    }

    @Test func cargosAndAbonosAreExactMoney() {
        let resumen = ResumenCartola(desde: day1, hasta: day2, totalCargos: 118_500, totalAbonos: 1_650_000)
        #expect(CartolasPresentation.cargos(resumen) == "$118.500")
        #expect(CartolasPresentation.abonos(resumen) == "+$1.650.000")
    }

    @Test func aFailedImportSaysItCouldNotBeProcessed() {
        #expect(CartolasPresentation.notProcessed == "Esta cartola no se pudo procesar.")
        #expect(CartolasPresentation.gone == "Esta cartola ya no existe.")
        #expect(CartolasPresentation.titulo == "Detalle de la cartola")
    }

    @Test func aMovementShowsItsCategoryOrSinCategoria() {
        let spend = MovimientoCartola(id: "t", fecha: day1, descripcion: "LIDER", monto: 5_000, esIngreso: false, categoria: "Supermercado")
        let income = MovimientoCartola(id: "t", fecha: day1, descripcion: "SUELDO", monto: 9_000, esIngreso: true, categoria: nil)
        #expect(CartolasPresentation.categoria(spend) == "Supermercado")
        #expect(CartolasPresentation.categoria(income) == "Sin categoría")
        #expect(CartolasPresentation.amount(spend) == "$5.000")
        #expect(CartolasPresentation.amount(income) == "+$9.000")
    }

    @Test func aMovementLabelSpeaksTheMarks() {
        var movement = MovimientoCartola(id: "t", fecha: day1, descripcion: "LIDER", monto: 5_000, esIngreso: false, categoria: "Supermercado")
        #expect(CartolasPresentation.movementLabel(movement) == "LIDER. 2 sep. Gasto de $5.000. Supermercado")
        movement.ignorado = true
        movement.sobregiro = true
        movement.traspaso = true
        #expect(CartolasPresentation.movementLabel(movement) ==
            "LIDER. 2 sep. Gasto de $5.000. Supermercado. \(DetalleBucketPresentation.ignoredSpoken). \(IngresosPresentation.overdraftSpoken). \(DetalleBucketPresentation.traspasoSpoken)")
    }

    @Test func outsideTotalsIsAnyMark() {
        var movement = MovimientoCartola(id: "t", fecha: day1, descripcion: "x", monto: 1, esIngreso: false, categoria: nil)
        #expect(!movement.outsideTotals)
        movement.sobregiro = true
        #expect(movement.outsideTotals)
    }
}
