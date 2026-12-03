import Foundation
import Testing
@testable import Mirach

/// What the plans screen offers to each kind of account (PLA-03, PLA-10).
struct PlanesPresentationTests {
    private let santiago = TimeZone(identifier: "America/Santiago")!

    private func plan(
        esPlus: Bool = true, origen: PlanCuenta.Origen? = nil, cupos: Int? = 40
    ) -> PlanCuenta {
        PlanCuenta(
            esPlus: esPlus, origen: origen, venceEn: nil, renueva: false, producto: nil, tienda: nil,
            prueba: nil, fundador: cupos.map { PlanCuenta.Fundador(cuposTotales: 100, cuposDisponibles: $0) }
        )
    }

    private func contenido(_ plan: PlanCuenta, ofertas: [OfertaPlus]? = FakePlusPurchases.precios) -> PlanesContenido {
        PlanesContenido(plan: plan, ofertas: ofertas, timeZone: santiago)
    }

    @Test func theFreePlanIsOfferedTheYearTheMonthAndTheFundadorPurchaseWithStorePrices() {
        let contenido = contenido(plan(esPlus: false))

        #expect(contenido.estado == PlanEstado(titulo: "Plan gratis", detalle: nil))
        #expect(contenido.ofertas == [
            .init(
                producto: .anual, titulo: "Anual", detalle: "$14.990 al año.",
                accion: "Suscribirme por $14.990 al año"
            ),
            .init(
                producto: .mensual, titulo: "Mensual", detalle: "$1.990 al mes.",
                accion: "Suscribirme por $1.990 al mes"
            ),
            .init(
                producto: .fundador, titulo: "Fundador",
                detalle: "Pago único de $39.990. Plus de por vida. Quedan 40 cupos.",
                accion: "Comprar por $39.990"
            ),
        ])
        #expect(contenido.nota == nil)
    }

    @Test func theTrialIsOfferedTheSameAsTheFreePlan() {
        #expect(contenido(plan(origen: .prueba)).ofertas.map(\.producto) == [.anual, .mensual, .fundador])
    }

    @Test func theLastFundadorSeatIsSingular() {
        let fundador = contenido(plan(esPlus: false, cupos: 1)).ofertas.last

        #expect(fundador?.detalle == "Pago único de $39.990. Plus de por vida. Queda 1 cupo.")
    }

    @Test func theFundadorPurchaseIsNotOfferedWithoutSeatsOrWhenItIsNotOnSale() {
        #expect(contenido(plan(esPlus: false, cupos: 0)).ofertas.map(\.producto) == [.anual, .mensual])
        #expect(contenido(plan(esPlus: false, cupos: nil)).ofertas.map(\.producto) == [.anual, .mensual])
    }

    @Test func duringTheLaunchOnlyTheFundadorPurchaseIsOffered() {
        let contenido = contenido(plan(origen: .lanzamiento))

        #expect(contenido.ofertas.map(\.producto) == [.fundador])
        #expect(contenido.nota == "Plus es gratis durante el lanzamiento. Con el plan Fundador lo conservas de por vida.")
    }

    @Test func duringTheLaunchWithoutSeatsThereIsNothingToBuy() {
        let contenido = contenido(plan(origen: .lanzamiento, cupos: 0))

        #expect(contenido.ofertas.isEmpty)
        #expect(contenido.nota == "Plus es gratis durante el lanzamiento. No necesitas comprar nada.")
    }

    @Test(arguments: [PlanCuenta.Origen.suscripcion, .fundador, .testerVitalicio])
    func anAccountThatAlreadyPaysOrHasPlusForLifeIsOfferedNothing(origen: PlanCuenta.Origen) {
        let contenido = contenido(plan(origen: origen))

        #expect(contenido.ofertas.isEmpty)
        #expect(contenido.nota == nil)
    }

    @Test func aStoreThatCannotBeReachedLeavesANoteInsteadOfOffers() {
        let contenido = contenido(plan(esPlus: false), ofertas: nil)

        #expect(contenido.ofertas.isEmpty)
        #expect(contenido.nota == "No pudimos cargar los precios. Inténtalo de nuevo más tarde.")
    }

    @Test func aProductTheStoreDoesNotSellIsLeftOut() {
        let onlyMonthly = [OfertaPlus(producto: .mensual, precio: "$1.990")]

        #expect(contenido(plan(esPlus: false), ofertas: onlyMonthly).ofertas.map(\.producto) == [.mensual])
        #expect(contenido(plan(esPlus: false), ofertas: []).nota == "No pudimos cargar los precios. Inténtalo de nuevo más tarde.")
    }

    @Test func theProductIdsAreTheOnesOfAppStoreConnect() {
        #expect(ProductoPlus.allCases.map(\.rawValue) == ["plus_mensual", "plus_anual", "plus_fundador"])
    }
}
