import Foundation
import Testing
@testable import Mirach

/// The plans screen: buying and restoring (PLA-03, PLA-05, PLA-10). The API decides the plan.
@MainActor
struct PlanesViewModelTests {
    private static let gratis = PlanCuenta(
        esPlus: false, origen: nil, venceEn: nil, renueva: false, producto: nil, tienda: nil,
        prueba: nil, fundador: PlanCuenta.Fundador(cuposTotales: 100, cuposDisponibles: 40)
    )

    private static func plus(_ origen: PlanCuenta.Origen) -> PlanCuenta {
        PlanCuenta(
            esPlus: true, origen: origen, venceEn: nil, renueva: false, producto: nil, tienda: nil,
            prueba: nil, fundador: PlanCuenta.Fundador(cuposTotales: 100, cuposDisponibles: 39)
        )
    }

    private struct Rig {
        let api: FakeMirachAPI
        let store: FakePlusPurchases
        let viewModel: PlanesViewModel
        let changes: Counter
    }

    @MainActor
    private final class Counter {
        var value = 0
    }

    /// `planes`: the answers of `GET /api/plan`, in order; the last one repeats.
    private func rig(planes: [Result<PlanCuenta, any Error>], attempts: Int = 3) -> Rig {
        let api = FakeMirachAPI()
        api.setPlanResults(planes)
        let store = FakePlusPurchases()
        let changes = Counter()
        let viewModel = PlanesViewModel(
            api: api, purchases: store, userId: "u-1",
            timeZone: TimeZone(identifier: "America/Santiago")!,
            confirmAttempts: attempts, confirmDelay: .seconds(2),
            sleep: { _ in },
            onPlanChanged: { changes.value += 1 }
        )
        return Rig(api: api, store: store, viewModel: viewModel, changes: changes)
    }

    private func ofertas(_ viewModel: PlanesViewModel) -> [ProductoPlus]? {
        guard case .loaded(let contenido) = viewModel.state else { return nil }
        return contenido.ofertas.map(\.producto)
    }

    // MARK: loading

    @Test func loadShowsThePlanAndWhatTheStoreSellsForThisAccount() async {
        let rig = rig(planes: [.success(Self.gratis)])
        #expect(rig.viewModel.state == .loading)

        await rig.viewModel.load()

        #expect(ofertas(rig.viewModel) == [.anual, .mensual, .fundador])
        #expect(rig.store.calls == [.ofertas(userId: "u-1")])
        #expect(rig.viewModel.aviso == nil)
    }

    @Test func anAccountWithNothingToBuyDoesNotAskTheStore() async {
        let rig = rig(planes: [.success(Self.plus(.fundador))])

        await rig.viewModel.load()

        #expect(ofertas(rig.viewModel) == [])
        #expect(rig.store.calls.isEmpty)
    }

    @Test func aStoreThatFailsStillShowsThePlan() async {
        let rig = rig(planes: [.success(Self.gratis)])
        rig.store.ofertasResult = .failure(URLError(.notConnectedToInternet))

        await rig.viewModel.load()

        guard case .loaded(let contenido) = rig.viewModel.state else {
            Issue.record("expected the plan on screen")
            return
        }
        #expect(contenido.ofertas.isEmpty)
        #expect(contenido.nota == PlanesContenido.preciosNoDisponibles)
    }

    @Test func aPlanThatCannotBeReadFailsAndRetryRecovers() async {
        let rig = rig(planes: [.failure(URLError(.timedOut)), .success(Self.gratis)])

        await rig.viewModel.load()
        #expect(rig.viewModel.state == .failed)
        #expect(rig.store.calls.isEmpty)

        await rig.viewModel.load()
        #expect(ofertas(rig.viewModel) == [.anual, .mensual, .fundador])
    }

    @Test func anExpiredSessionShowsNoError() async {
        let rig = rig(planes: [.failure(APIError.sessionExpired)])

        await rig.viewModel.load()

        #expect(rig.viewModel.state == .loading)
    }

    // MARK: buying

    @Test func aSubscriptionIsConfirmedOnceTheAPIReportsIt() async {
        // The webhook arrives a moment after the store charges: the first read is still free.
        let rig = rig(planes: [.success(Self.gratis), .success(Self.gratis), .success(Self.plus(.suscripcion))])
        await rig.viewModel.load()

        await rig.viewModel.comprar(.anual)

        #expect(rig.store.calls.last == .comprar(.anual, userId: "u-1"))
        #expect(rig.viewModel.aviso == .compraLista)
        #expect(rig.api.planCalls == 3)
        #expect(ofertas(rig.viewModel) == [])
        #expect(rig.changes.value == 1)
        #expect(rig.viewModel.comprando == nil)
    }

    @Test func theFundadorPurchaseIsConfirmedByItsOwnOrigin() async {
        let rig = rig(planes: [.success(Self.gratis), .success(Self.plus(.fundador))])
        await rig.viewModel.load()

        await rig.viewModel.comprar(.fundador)

        #expect(rig.viewModel.aviso == .compraLista)
        #expect(rig.changes.value == 1)
    }

    @Test func aSubscriptionIsNotConfirmedByAPlanThatComesFromSomethingElse() async {
        // Still on the trial: the purchase has not reached the API.
        let rig = rig(planes: [.success(Self.gratis), .success(Self.plus(.prueba))], attempts: 2)
        await rig.viewModel.load()

        await rig.viewModel.comprar(.mensual)

        #expect(rig.viewModel.aviso == .compraEnProceso)
        #expect(rig.changes.value == 0)
    }

    @Test func aPurchaseTheAPIDoesNotConfirmInTimeIsNotAnError() async {
        let rig = rig(planes: [.success(Self.gratis)], attempts: 3)
        await rig.viewModel.load()

        await rig.viewModel.comprar(.mensual)

        #expect(rig.viewModel.aviso == .compraEnProceso)
        #expect(rig.viewModel.aviso?.esError == false)
        // The load, then the three attempts.
        #expect(rig.api.planCalls == 4)
        #expect(rig.changes.value == 0)
    }

    @Test func aFailedPlanReadWhileConfirmingCountsAsNotYet() async {
        let rig = rig(planes: [
            .success(Self.gratis), .failure(URLError(.timedOut)), .success(Self.plus(.suscripcion)),
        ])
        await rig.viewModel.load()

        await rig.viewModel.comprar(.mensual)

        #expect(rig.viewModel.aviso == .compraLista)
    }

    @Test func aCancelledPurchaseSaysNothingAndDoesNotReadThePlan() async {
        let rig = rig(planes: [.success(Self.gratis)])
        rig.store.compraResult = .cancelada
        await rig.viewModel.load()

        await rig.viewModel.comprar(.mensual)

        #expect(rig.viewModel.aviso == nil)
        #expect(rig.api.planCalls == 1)
        #expect(ofertas(rig.viewModel) == [.anual, .mensual, .fundador])
    }

    @Test func aPendingPurchaseIsExplained() async {
        let rig = rig(planes: [.success(Self.gratis)])
        rig.store.compraResult = .pendiente
        await rig.viewModel.load()

        await rig.viewModel.comprar(.mensual)

        #expect(rig.viewModel.aviso == .compraPendiente)
        #expect(rig.api.planCalls == 1)
    }

    @Test func aFailedPurchaseIsReportedAsAnError() async {
        let rig = rig(planes: [.success(Self.gratis)])
        rig.store.compraResult = .fallida
        await rig.viewModel.load()

        await rig.viewModel.comprar(.mensual)

        #expect(rig.viewModel.aviso == .compraFallida)
        #expect(rig.viewModel.aviso?.esError == true)
    }

    @Test func onlyOnePurchaseRunsAtATime() async {
        let rig = rig(planes: [.success(Self.gratis)])
        rig.store.compraResult = .cancelada
        await rig.viewModel.load()
        let viewModel = rig.viewModel
        rig.store.duringCompra = {
            #expect(viewModel.comprando == .anual)
            #expect(viewModel.ocupado)
            // A second tap, and a restore, while the store sheet is up.
            await viewModel.comprar(.mensual)
            await viewModel.restaurar()
        }

        await viewModel.comprar(.anual)

        #expect(rig.store.calls == [.ofertas(userId: "u-1"), .comprar(.anual, userId: "u-1")])
        #expect(!viewModel.ocupado)
    }

    @Test func nothingCanBeBoughtBeforeThePlanIsKnown() async {
        let rig = rig(planes: [.failure(URLError(.timedOut))])
        await rig.viewModel.load()

        await rig.viewModel.comprar(.mensual)
        await rig.viewModel.restaurar()

        #expect(rig.store.calls.isEmpty)
    }

    // MARK: restoring (PLA-05)

    @Test func restoredPurchasesAreConfirmedByTheAPI() async {
        let rig = rig(planes: [.success(Self.gratis), .success(Self.plus(.fundador))])
        await rig.viewModel.load()

        await rig.viewModel.restaurar()

        #expect(rig.store.calls.last == .restaurar(userId: "u-1"))
        #expect(rig.viewModel.aviso == .restauracionLista)
        #expect(rig.changes.value == 1)
        #expect(!rig.viewModel.restaurando)
    }

    @Test func restoredPurchasesTheAPIDoesNotConfirmInTimeAreNotAnError() async {
        let rig = rig(planes: [.success(Self.gratis)], attempts: 2)
        await rig.viewModel.load()

        await rig.viewModel.restaurar()

        #expect(rig.viewModel.aviso == .restauracionEnProceso)
        #expect(rig.api.planCalls == 3)
    }

    @Test func aStoreAccountWithoutPurchasesSaysSo() async {
        let rig = rig(planes: [.success(Self.gratis)])
        rig.store.restauracionResult = .sinCompras
        await rig.viewModel.load()

        await rig.viewModel.restaurar()

        #expect(rig.viewModel.aviso == .sinComprasQueRestaurar)
        #expect(rig.api.planCalls == 1)
    }

    @Test func aFailedRestoreIsReportedAsAnError() async {
        let rig = rig(planes: [.success(Self.gratis)])
        rig.store.restauracionResult = .fallida
        await rig.viewModel.load()

        await rig.viewModel.restaurar()

        #expect(rig.viewModel.aviso == .restauracionFallida)
        #expect(rig.viewModel.aviso?.esError == true)
    }

    @Test func aNewPurchaseClearsThePreviousNotice() async {
        let rig = rig(planes: [.success(Self.gratis)])
        rig.store.compraResult = .fallida
        await rig.viewModel.load()
        await rig.viewModel.comprar(.mensual)
        #expect(rig.viewModel.aviso == .compraFallida)

        rig.store.compraResult = .cancelada
        await rig.viewModel.comprar(.mensual)

        #expect(rig.viewModel.aviso == nil)
    }
}
