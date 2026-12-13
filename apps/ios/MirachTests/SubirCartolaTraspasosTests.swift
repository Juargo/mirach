import Foundation
import Testing
@testable import Mirach

/// S2: the entry to screen 25 after a successful import.
@MainActor
struct SubirCartolaTraspasosTests {
    private let xlsx = URL(fileURLWithPath: "/picked/cartola.xlsx")

    private func fake(_ result: Result<TraspasosSugeridos, any Error> = .success(SampleData.traspasosSeptiembre)) -> FakeMirachAPI {
        let api = FakeMirachAPI()
        api.setTraspasosResults([result])
        return api
    }

    private func imported(_ api: FakeMirachAPI) async -> SubirCartolaViewModel {
        let viewModel = await SubirCartolaViewModel.opened(api: api, staging: FakeCartolaStaging())
        await viewModel.chooseFile(xlsx)
        await viewModel.uploadAsIs()
        return viewModel
    }

    @Test func afterAnImportTheEntryCountsTheSuggestionsOfTheLatestMonth() async {
        let api = fake()
        let viewModel = await imported(api)

        guard case .exito = viewModel.state else { Issue.record("not imported"); return }
        #expect(viewModel.traspasosPendientes == 2)
        // The import result names no month: the API resolves the latest one.
        #expect(api.traspasosCalls == [nil])
    }

    @Test func theEntryIsHiddenWhenTheCallFailsOrReturnsNoneAndTheResultStaysOnScreen() async {
        for result: Result<TraspasosSugeridos, any Error> in [
            .failure(URLError(.notConnectedToInternet)),
            .success(TraspasosSugeridos(periodo: Periodo("2026-09")!, sugerencias: [])),
        ] {
            let viewModel = await imported(fake(result))

            guard case .exito = viewModel.state else { Issue.record("not imported"); return }
            #expect(viewModel.traspasosPendientes == 0)
        }
    }

    @Test func noSuggestionsAreAskedForUntilTheImportSucceeds() async {
        let api = fake()
        let viewModel = await SubirCartolaViewModel.opened(api: api, staging: FakeCartolaStaging())

        await viewModel.chooseFile(xlsx)

        #expect(api.traspasosCalls.isEmpty)
        #expect(viewModel.traspasosPendientes == 0)
    }

    @Test func comingBackFromScreen25ReadsTheCountAgain() async {
        let api = fake()
        let viewModel = await imported(api)
        api.setTraspasosResults([.success(TraspasosSugeridos(periodo: Periodo("2026-09")!, sugerencias: [SampleData.traspasosSeptiembre.sugerencias[0]]))])

        await viewModel.refreshTraspasos()

        #expect(viewModel.traspasosPendientes == 1)
    }

    @Test func startingAnotherUploadDropsTheEntry() async {
        let viewModel = await imported(fake())

        viewModel.discard()

        #expect(viewModel.traspasosPendientes == 0)
        await viewModel.refreshTraspasos()
        #expect(viewModel.traspasosPendientes == 0)
    }
}
