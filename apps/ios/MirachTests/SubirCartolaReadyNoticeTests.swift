import Foundation
import Testing
@testable import Mirach

@MainActor
struct SubirCartolaReadyNoticeTests {
    private let xlsx = URL(fileURLWithPath: "/picked/cartola.xlsx")

    private func make(_ api: FakeMirachAPI = FakeMirachAPI()) async -> SubirCartolaViewModel {
        await SubirCartolaViewModel.opened(api: api, staging: FakeCartolaStaging())
    }

    private func previewFinishedAway() async -> SubirCartolaViewModel {
        let viewModel = await make()
        viewModel.uploadTabVisibilityChanged(false)
        await viewModel.chooseFile(xlsx)
        return viewModel
    }

    @Test func aPreviewFinishingAwayFromTheUploadTabAnnouncesTheStatementWithItsBank() async {
        let viewModel = await previewFinishedAway()

        #expect(viewModel.readyNotice == "Tu cartola de Banco de Chile está lista")
    }

    @Test func aPreviewFinishingOnTheUploadTabAnnouncesNothing() async {
        let viewModel = await make()
        viewModel.uploadTabVisibilityChanged(true)

        await viewModel.chooseFile(xlsx)

        #expect(viewModel.readyNotice == nil)
    }

    @Test func openingTheUploadTabClearsTheNotice() async {
        let viewModel = await previewFinishedAway()

        viewModel.uploadTabVisibilityChanged(true)

        #expect(viewModel.readyNotice == nil)
        viewModel.uploadTabVisibilityChanged(false)
        #expect(viewModel.readyNotice == nil)
    }

    @Test func discardingClearsTheNotice() async {
        let viewModel = await previewFinishedAway()

        viewModel.discard()

        #expect(viewModel.readyNotice == nil)
    }

    @Test func endingTheSessionClearsTheNotice() async {
        let viewModel = await previewFinishedAway()

        viewModel.endSession()

        #expect(viewModel.readyNotice == nil)
    }

    @Test func committingClearsTheNotice() async {
        let viewModel = await previewFinishedAway()

        await viewModel.uploadAsIs()

        #expect(viewModel.state == .exito(.init(banco: "Banco de Chile", totalTransacciones: 37, duplicadosOmitidos: 5)))
        #expect(viewModel.readyNotice == nil)
    }

    @Test func aPreviewThatEndsWithoutADecisionAnnouncesNothing() async {
        let api = FakeMirachAPI()
        api.setPreviewResults([.failure(IngestaError.fileUnreadable)])
        let viewModel = await make(api)
        viewModel.uploadTabVisibilityChanged(false)

        await viewModel.chooseFile(xlsx)

        #expect(viewModel.readyNotice == nil)
    }
}
