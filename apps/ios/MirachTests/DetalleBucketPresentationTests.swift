import Testing
@testable import Mirach

struct DetalleBucketPresentationTests {
    @Test func countsUseTheSingularForOne() {
        #expect(DetalleBucketPresentation.movements(1) == "1 movimiento")
        #expect(DetalleBucketPresentation.movements(0) == "0 movimientos")
        #expect(DetalleBucketPresentation.categories(1) == "1 categoría")
        #expect(DetalleBucketPresentation.categories(3) == "3 categorías")
    }

    @Test func theHeaderIsReadWithTheSpendSignAndTheTarget() {
        #expect(DetalleBucketPresentation.headerLabel(SampleData.deseosDetalle)
            == "Gustos. Gasto de $610.400. 33% del ingreso. Meta 30%. 4 movimientos. 3 categorías")
    }

    @Test func aMissingPercentageAndTargetAreSaidOrLeftOut() {
        let detalle = BucketDetalle(
            bucket: .ahorro, periodo: Periodo("2026-09")!, total: 0, porcentajeBp: nil, metaBp: nil,
            totalTransacciones: 0, totalCategorias: 0, grupos: []
        )
        #expect(DetalleBucketPresentation.headerLabel(detalle)
            == "Ahorro. Sin gasto. sin porcentaje del ingreso. 0 movimientos. 0 categorías")
    }

    @Test func anIgnoredMovementSaysItDoesNotCountInTheTotals() {
        let ignored = MovimientoBucket(
            id: "t", fecha: SampleData.date(day: 0), descripcion: "NETFLIX.COM", origen: "Manual", monto: 15_480, ignorado: true
        )
        #expect(DetalleBucketPresentation.rowLabel(ignored)
            == "NETFLIX.COM. Gasto de $15.480. 3 oct. Manual. ignorado, no cuenta en los totales")
    }

    @Test func theIgnoreCopyIsTheSpecs() {
        #expect(DetalleBucketPresentation.ignoredMark == "Ignorado")
        #expect(DetalleBucketPresentation.ignoreActionTitle(ignored: false) == "Ignorar movimiento")
        #expect(DetalleBucketPresentation.ignoreActionTitle(ignored: true) == "Volver a contarlo")
        #expect(DetalleBucketPresentation.ignoredNotice(ignorado: true) == "Movimiento ignorado")
        #expect(DetalleBucketPresentation.ignoredNotice(ignorado: false) == "Movimiento contado de nuevo")
        #expect(DetalleBucketPresentation.ignoreFailed(connection: true)
            == "No pudimos actualizar el movimiento. Revisa tu conexión e inténtalo de nuevo.")
        #expect(DetalleBucketPresentation.ignoreFailed(connection: false)
            == "No pudimos actualizar el movimiento. Inténtalo de nuevo.")
    }

    @Test func aRefundInsideTheBucketIsNotReadAsSpend() {
        let refund = MovimientoBucket(id: "t", fecha: SampleData.date(day: 0), descripcion: "DEVOLUCION", origen: "Manual", monto: -5_000)
        #expect(DetalleBucketPresentation.rowLabel(refund) == "DEVOLUCION. Reembolso neto de $5.000. 3 oct. Manual")
    }

    @Test func aRowIsReadWithDescriptionAmountDateAndOrigin() {
        let row = SampleData.deseosDetalle.grupos[0].transacciones[0]
        #expect(DetalleBucketPresentation.rowLabel(row) == "RESTAURANT LA PUNTA. Gasto de $118.500. 3 oct. Banco de Chile")
    }

    @Test func aGroupIsReadWithItsCountAndSubtotal() {
        #expect(DetalleBucketPresentation.groupLabel(SampleData.deseosDetalle.grupos[0])
            == "Restaurantes. 2 movimientos. Gasto de $210.900")
    }

    @Test func theBucketChangeMessageNamesBothBucketsWithTheOfficialLabels() {
        let text = DetalleBucketPresentation.bucketChangeMessage(from: .deseos, to: .necesidades)
        #expect(text == "Este movimiento pasará de Gustos a Necesidades y cambiará el cálculo del mes.")
    }

    // MARK: apply to similar movements (Figma 09)

    @Test func theCheckboxNamesTheSuggestedText() {
        #expect(DetalleBucketPresentation.applyTitle("transferencia a j perez") == "Aplicar a “transferencia a j perez”")
    }

    @Test func theSubtitleCountsTheOtherMovementsAndTheNextOnes() {
        #expect(DetalleBucketPresentation.applySubtitle(0) == "Los próximos que lleguen")
        #expect(DetalleBucketPresentation.applySubtitle(1) == "1 movimiento más y los próximos que lleguen")
        #expect(DetalleBucketPresentation.applySubtitle(2) == "2 movimientos más y los próximos que lleguen")
    }

    @Test func aTextOfAnotherCategorySaysItWillMoveHere() {
        let existente = PatronExistente(patronId: "p-1", categoriaId: "cat-super", categoria: "Supermercado", bucket: .necesidades)
        #expect(DetalleBucketPresentation.applyElsewhere(existente, categoriaId: "cat-rest")
            == "Ya está en Supermercado: se moverá aquí.")
        #expect(DetalleBucketPresentation.applyElsewhere(existente, categoriaId: "cat-super") == nil)
        #expect(DetalleBucketPresentation.applyElsewhere(nil, categoriaId: "cat-rest") == nil)
    }

    @Test func voiceOverReadsTheCheckboxAsOneSentence() {
        let existente = PatronExistente(patronId: "p-1", categoriaId: "cat-super", categoria: "Supermercado", bucket: .necesidades)
        let parecidos = Parecidos(patron: "netflix", total: 1, existente: existente)
        #expect(DetalleBucketPresentation.applyLabel(parecidos, categoriaId: "cat-rest")
            == "Aplicar a “netflix”. 1 movimiento más y los próximos que lleguen. Ya está en Supermercado: se moverá aquí.")
    }

    @Test func theAnnouncementAddsTheMovedOnesOnlyWhenThereAreAny() {
        let plain = Reclasificacion(categoriaId: "c", categoriaNombre: "Ropa", bucket: .deseos)
        var applied = plain
        applied.movidos = 3
        #expect(DetalleBucketPresentation.movedAnnouncement(plain) == "Movida a Gustos · Ropa")
        #expect(DetalleBucketPresentation.movedAnnouncement(applied) == "Movida a Gustos · Ropa · 3 movidos")
    }

    @Test func guardarSaysWhereTheMovementGoesOrThatACategoryIsMissing() {
        let ropa = CategoriaCatalogo(id: "cat-ropa", nombre: "Ropa", bucket: .deseos)
        #expect(DetalleBucketPresentation.saveHint(ropa) == "Mueve el movimiento a Ropa")
        #expect(DetalleBucketPresentation.saveHint(nil) == "Elige una categoría primero")
    }
}
