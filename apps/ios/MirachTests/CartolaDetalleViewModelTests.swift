import Foundation
import Testing
@testable import Mirach

@MainActor
struct CartolaDetalleViewModelTests {
    private final class Spy {
        var deleted: [String] = []
        var listRefreshed = 0
    }

    private func make(
        _ api: FakeMirachAPI = FakeMirachAPI(), cartola: CartolaSubida = SampleData.cartolas[0],
        deletion: CartolasSubidasViewModel.Message? = .deleted, spy: Spy = Spy()
    ) -> CartolaDetalleViewModel {
        CartolaDetalleViewModel(
            cartola: cartola, api: api,
            delete: { spy.deleted.append($0.id); return deletion },
            refreshList: { spy.listRefreshed += 1 }
        )
    }

    @Test func startsLoadingThenShowsTheDetailOfThatImport() async {
        let api = FakeMirachAPI()
        let viewModel = make(api)
        #expect(viewModel.state == .loading)

        await viewModel.load()

        #expect(viewModel.state == .loaded(SampleData.cartolaDetalle))
        #expect(api.cartolaDetalleCalls == ["g-3"])
    }

    @Test func aFailedImportLoadsWithoutMovements() async {
        let api = FakeMirachAPI()
        api.setCartolaDetalleResults([.success(SampleData.cartolaDetalleFallida)])
        let viewModel = make(api, cartola: SampleData.cartolas[1])

        await viewModel.load()

        guard case .loaded(let detalle) = viewModel.state else { Issue.record("expected loaded"); return }
        #expect(detalle.cartola.estado == .fallida)
        #expect(detalle.movimientos.isEmpty)
    }

    @Test func connectionAndServerFailuresAreToldApartAndRetryAsksAgain() async {
        let api = FakeMirachAPI()
        api.setCartolaDetalleResults([
            .failure(URLError(.notConnectedToInternet)), .failure(APIError.badStatus(503)), .success(SampleData.cartolaDetalle),
        ])
        let viewModel = make(api)

        await viewModel.load()
        #expect(viewModel.state == .failed(.connection))
        await viewModel.retry()
        #expect(viewModel.state == .failed(.server))
        await viewModel.retry()
        #expect(viewModel.state == .loaded(SampleData.cartolaDetalle))
    }

    @Test func cancellationAndAnExpiredSessionShowNothing() async {
        for error: any Error in [CancellationError(), URLError(.cancelled), APIError.sessionExpired] {
            let api = FakeMirachAPI()
            api.setCartolaDetalleResults([.failure(error)])
            let viewModel = make(api)
            await viewModel.load()
            #expect(viewModel.state == .loading)
        }
    }

    @Test func aMissingImportOnLoadSaysSoClosesAndRefreshesTheList() async {
        let api = FakeMirachAPI()
        api.setCartolaDetalleResults([.failure(CartolaDetalleError.notFound)])
        let spy = Spy()
        let viewModel = make(api, spy: spy)

        await viewModel.load()

        #expect(viewModel.notice == "Esta cartola ya no existe.")
        #expect(viewModel.isClosed)
        #expect(spy.listRefreshed == 1)
        #expect(spy.deleted.isEmpty)
    }

    @Test func aLateAnswerFromAnOlderLoadIsDropped() async {
        let api = FakeMirachAPI()
        api.setCartolaDetalleResults([.failure(URLError(.timedOut)), .success(SampleData.cartolaDetalle)])
        let viewModel = make(api)

        await viewModel.load()
        await viewModel.retry()

        #expect(viewModel.state == .loaded(SampleData.cartolaDetalle))
    }

    // MARK: deleting

    @Test func deletingGoesThroughTheListsPathAndClosesTheDetail() async {
        let spy = Spy()
        let viewModel = make(spy: spy)
        await viewModel.load()

        viewModel.requestDeletion()
        #expect(viewModel.isConfirming)
        await viewModel.confirmDeletion()

        #expect(spy.deleted == ["g-3"])
        #expect(viewModel.isClosed)
        #expect(!viewModel.isConfirming)
        #expect(viewModel.notice == nil)
    }

    @Test func cancellingTheConfirmationDeletesNothing() async {
        let spy = Spy()
        let viewModel = make(spy: spy)
        viewModel.requestDeletion()

        viewModel.cancelDeletion()

        #expect(!viewModel.isConfirming)
        #expect(spy.deleted.isEmpty)
        #expect(!viewModel.isClosed)
    }

    @Test func aMissingImportOnDeleteSaysSoAndCloses() async {
        let viewModel = make(deletion: .alreadyGone)
        await viewModel.load()

        await viewModel.confirmDeletion()

        #expect(viewModel.notice == "Esta cartola ya no existe.")
        #expect(viewModel.isClosed)
    }

    @Test func aFailedDeletionStaysOpenWithTheListsMessage() async {
        let viewModel = make(deletion: .failed)
        await viewModel.load()

        await viewModel.confirmDeletion()

        #expect(viewModel.notice == "No se pudo eliminar la cartola. Intenta nuevamente.")
        #expect(!viewModel.isClosed)
        #expect(!viewModel.isDeleting)
    }

    @Test func aDeletionThatSaysNothingStaysOpenSilently() async {
        let viewModel = make(deletion: nil)
        await viewModel.load()

        await viewModel.confirmDeletion()

        #expect(viewModel.notice == nil)
        #expect(!viewModel.isClosed)
    }

    @Test func theListDeletionPathDeletesRefreshesAndNotifies() async {
        let api = FakeMirachAPI()
        let notified = Notified()
        let list = CartolasSubidasViewModel(api: api, onChange: { notified.count += 1 })
        await list.load()
        let detail = CartolaDetalleViewModel(
            cartola: SampleData.cartolas[0], api: api,
            delete: { await list.confirmDeletion($0) },
            refreshList: { await list.refresh() }
        )
        api.setIngestasResults([.success(Array(SampleData.cartolas.dropFirst()))])
        await detail.load()

        await detail.confirmDeletion()

        #expect(api.eliminarCalls == ["g-3"])
        #expect(notified.count == 1)
        #expect(list.state == .loaded(Array(SampleData.cartolas.dropFirst())))
        #expect(detail.isClosed)
    }

    private final class Notified { var count = 0 }
}
