import Foundation
import Testing
@testable import Mirach

struct TraspasosPresentationTests {
    private var pair: TraspasoSugerido { SampleData.traspasosSeptiembre.sugerencias[0] }

    // MARK: S1 and S7 copy

    @Test func theScreenCopyIsTheSpecs() {
        #expect(TraspasosPresentation.title == "Confirmar traspaso propio")
        #expect(TraspasosPresentation.intro
            == "Estos movimientos parecen un traspaso entre tus cuentas. Si lo confirmas, no cuentan como ingreso ni gasto.")
        #expect(TraspasosPresentation.confirm == "Confirmar")
        #expect(TraspasosPresentation.discard == "No es traspaso")
        #expect(TraspasosPresentation.undo == "Deshacer")
        #expect(TraspasosPresentation.empty == "No hay traspasos por confirmar este mes.")
        #expect(TraspasosPresentation.confirmedNotice == "Traspaso confirmado")
        #expect(TraspasosPresentation.discardedNotice == "No volveremos a sugerir este par.")
    }

    @Test func aCardShowsTheAmountBothAccountsAndTheirDescriptionAndDate() {
        #expect(TraspasosPresentation.amount(pair) == "$300.000")
        #expect(TraspasosPresentation.outgoing(pair) == "Sale de Banco de Chile")
        #expect(TraspasosPresentation.incoming(pair) == "Llega a BancoEstado")
        #expect(TraspasosPresentation.detail(pair.cargo) == "TRANSF A CTA PROPIA · 4 oct")
        #expect(TraspasosPresentation.detail(pair.abono) == "ABONO TRANSFERENCIA · 4 oct")
        #expect(TraspasosPresentation.cardLabel(pair)
            == "$300.000. Sale de Banco de Chile: TRANSF A CTA PROPIA · 4 oct. Llega a BancoEstado: ABONO TRANSFERENCIA · 4 oct")
    }

    @Test func theAmountIsTheSizeOfTheTransferWhateverTheSignOfItsSide() {
        let negative = TraspasoSugerido(
            cargo: LadoTraspaso(id: "c", fecha: SampleData.date(day: 0), descripcion: "x", origen: "Manual", monto: -9_007_199_254_740_993),
            abono: pair.abono
        )
        #expect(TraspasosPresentation.amount(negative) == "$9.007.199.254.740.993")
    }

    // MARK: S2 entry

    @Test func theEntryTitleCountsThePossibleTransfers() {
        #expect(TraspasosPresentation.entryTitle(1) == "Revisar 1 traspaso posible")
        #expect(TraspasosPresentation.entryTitle(2) == "Revisar 2 traspasos posibles")
        #expect(TraspasosPresentation.entryTitle(12) == "Revisar 12 traspasos posibles")
    }

    // MARK: S7 errors

    @Test func eachErrorHasItsOwnMessage() {
        #expect(TraspasosPresentation.message(for: .alreadyInTransfer) == "Uno de estos movimientos ya está en otro traspaso.")
        #expect(TraspasosPresentation.message(for: .movementNotFound) == "Ese movimiento ya no existe.")
        #expect(TraspasosPresentation.message(for: .criteriaNotMet) == "Estos movimientos ya no forman un traspaso.")
        #expect(TraspasosPresentation.saveFailed(connection: true)
            == "No pudimos guardar el cambio. Revisa tu conexión e inténtalo de nuevo.")
        #expect(TraspasosPresentation.saveFailed(connection: false) == "No pudimos guardar el cambio. Inténtalo de nuevo.")
    }

    // MARK: S3 the mark

    @Test func theMarkIsTextAndVoiceOverSaysItDoesNotCount() {
        #expect(DetalleBucketPresentation.traspasoMark == "Traspaso")
        #expect(DetalleBucketPresentation.traspasoSpoken == "traspaso entre tus cuentas, no cuenta en los totales")
    }

    @Test func aTransferRowInABucketSaysItIsATransfer() {
        let row = MovimientoBucket(
            id: "t", fecha: SampleData.date(day: 0), descripcion: "TRANSF A CTA PROPIA", origen: "Banco de Chile",
            monto: 300_000, traspaso: true
        )
        #expect(DetalleBucketPresentation.rowLabel(row)
            == "TRANSF A CTA PROPIA. Gasto de $300.000. 3 oct. Banco de Chile. traspaso entre tus cuentas, no cuenta en los totales")
        #expect(row.outsideTotals)
    }

    @Test func aTransferRowInMovimientosSaysItIsATransfer() {
        let row = MovimientoBucket(
            id: "t", fecha: SampleData.date(day: 0), descripcion: "TRANSF A CTA PROPIA", origen: "Banco de Chile",
            monto: 300_000, traspaso: true
        )
        #expect(MovimientosPresentation.rowLabel(row)
            == "TRANSF A CTA PROPIA. 3 oct. Gasto de $300.000. traspaso entre tus cuentas, no cuenta en los totales")
    }

    @Test func aTransferIncomeSaysItIsATransfer() {
        var income = SampleData.ingresosSeptiembre.transacciones[0]
        income.traspaso = true
        #expect(IngresosPresentation.rowLabel(income)
            == "SUELDO EMPRESA. Ingreso de $1.650.000. 3 oct. Banco de Chile. traspaso entre tus cuentas, no cuenta en los totales")
        #expect(income.outsideTotals)
    }

    @Test func theOtherMarksStillSayWhatTheyDid() {
        var income = SampleData.ingresosSeptiembre.transacciones[0]
        income.ignorado = true
        income.sobregiro = true
        #expect(IngresosPresentation.rowLabel(income).hasSuffix(
            ". ignorado, no cuenta en los totales. sobregiro, no cuenta en los totales"
        ))
        let ignored = MovimientoBucket(
            id: "t", fecha: SampleData.date(day: 0), descripcion: "NETFLIX.COM", origen: "Manual", monto: 15_480, ignorado: true
        )
        #expect(MovimientosPresentation.rowLabel(ignored) == "NETFLIX.COM. 3 oct. Gasto de $15.480. ignorado, no cuenta en los totales")
        #expect(ignored.outsideTotals)
        #expect(!MovimientoBucket(id: "t", fecha: SampleData.date(day: 0), descripcion: "x", origen: "Manual", monto: 1).outsideTotals)
    }

    // MARK: S4 refunds

    @Test func aRefundShowsItsMinusInMovimientosAndAsMoneyComingInInTheBucketDetail() {
        // Movimientos uses the plain money formatter: a negative amount carries its minus.
        #expect(Format.money(-5_000) == "-$5.000")
        // The bucket detail shows spend with «-» (the API sends it positive), so a refund reads as money back.
        #expect(Format.expense(-5_000) == "+$5.000")
        #expect(Format.expense(5_000) == "-$5.000")
        let refund = MovimientoBucket(id: "t", fecha: SampleData.date(day: 0), descripcion: "DEVOLUCION", origen: "Manual", monto: -5_000)
        #expect(MovimientosPresentation.rowLabel(refund) == "DEVOLUCION. 3 oct. Reembolso neto de $5.000")
    }

    @Test func aNegativeCategorySubtotalIsReadAsMoneyBack() {
        let group = GrupoCategoria(
            categoriaId: "cat-1", nombre: "Restaurantes", icono: nil, subtotal: -5_000, conteo: 1, transacciones: []
        )
        #expect(DetalleBucketPresentation.groupLabel(group) == "Restaurantes. 1 movimiento. Reembolso neto de $5.000")
        #expect(MovimientosPresentation.groupLabel(group) == "Restaurantes. 1 movimiento. -$5.000")
    }
}
