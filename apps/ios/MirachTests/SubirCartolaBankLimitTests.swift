import Foundation
import Testing
@testable import Mirach

/// The explanation of the free plan's bank limit before the file is asked for (IMP-24, S16).
@MainActor
struct SubirCartolaBankLimitTests {
    private let xlsx = URL(fileURLWithPath: "/picked/cartola.xlsx")

    private static func free(maximo: Int, usados: [String]) -> PlanCuenta {
        PlanCuenta(
            esPlus: false, origen: nil, venceEn: nil, renueva: false, producto: nil, tienda: nil,
            prueba: nil, fundador: nil, bancos: .init(maximo: maximo, usados: usados)
        )
    }

    private func make(
        _ plans: [Result<PlanCuenta, any Error>]
    ) async -> (SubirCartolaViewModel, FakeMirachAPI) {
        let api = FakeMirachAPI()
        api.setPlanResults(plans)
        let viewModel = await SubirCartolaViewModel.opened(api: api, staging: FakeCartolaStaging())
        return (viewModel, api)
    }

    // MARK: wording

    @Test func explainsTheLimitWithTwoBanks() async {
        let (viewModel, _) = await make([.success(Self.free(maximo: 2, usados: ["Banco de Chile", "BancoEstado"]))])

        await viewModel.refreshPlan()

        #expect(viewModel.bankLimitMessage == "En el plan gratis puedes importar desde 2 bancos. Ya usas Banco de Chile y BancoEstado. Puedes seguir subiendo cartolas de esos bancos o pasar a Plus para usar los demás.")
    }

    @Test func explainsTheLimitWithOneBank() async {
        let (viewModel, _) = await make([.success(Self.free(maximo: 1, usados: ["BCI"]))])

        await viewModel.refreshPlan()

        #expect(viewModel.bankLimitMessage == "En el plan gratis puedes importar desde 1 banco. Ya usas BCI. Puedes seguir subiendo cartolas de ese banco o pasar a Plus para usar los demás.")
    }

    @Test func explainsTheLimitWithThreeBanks() async {
        let (viewModel, _) = await make([.success(Self.free(maximo: 3, usados: ["A", "B", "C"]))])

        await viewModel.refreshPlan()

        #expect(viewModel.bankLimitMessage == "En el plan gratis puedes importar desde 3 bancos. Ya usas A, B y C. Puedes seguir subiendo cartolas de esos bancos o pasar a Plus para usar los demás.")
    }

    // MARK: when it shows

    @Test func nothingShowsBeforeThePlanIsKnown() async {
        let (viewModel, _) = await make([.success(Self.free(maximo: 2, usados: ["A", "B"]))])

        #expect(viewModel.bankLimitMessage == nil)
        #expect(viewModel.state == .inicial(message: nil))
    }

    @Test func nothingShowsBelowTheMaximum() async {
        let (viewModel, _) = await make([.success(Self.free(maximo: 2, usados: ["A"]))])

        await viewModel.refreshPlan()

        #expect(viewModel.bankLimitMessage == nil)
    }

    @Test func nothingShowsWithoutABankLimit() async {
        let (viewModel, _) = await make([.success(FakeMirachAPI.planLanzamiento)])

        await viewModel.refreshPlan()

        #expect(viewModel.bankLimitMessage == nil)
    }

    @Test func aFailedReadShowsNothingAndNeverAnError() async {
        let (viewModel, _) = await make([.failure(APIError.badStatus(503))])

        await viewModel.refreshPlan()

        #expect(viewModel.bankLimitMessage == nil)
        #expect(viewModel.state == .inicial(message: nil))
    }

    @Test func aFailedReadKeepsWhatWasKnown() async {
        let (viewModel, _) = await make([
            .success(Self.free(maximo: 2, usados: ["A", "B"])), .failure(APIError.badStatus(502)),
        ])
        await viewModel.refreshPlan()
        let known = viewModel.bankLimitMessage

        await viewModel.refreshPlan()

        #expect(known != nil)
        #expect(viewModel.bankLimitMessage == known)
    }

    @Test func choosingAFileStaysPossibleWhileTheExplanationShows() async {
        let (viewModel, api) = await make([.success(Self.free(maximo: 2, usados: ["A", "B"]))])
        await viewModel.refreshPlan()

        await viewModel.chooseFile(xlsx)

        #expect(api.previewCalls.count == 1)
        #expect(viewModel.state != .inicial(message: nil))
    }

    // MARK: reading again, and the end of the session

    @Test func theLimitDisappearsWhenAReadSaysPlus() async {
        let (viewModel, _) = await make([
            .success(Self.free(maximo: 2, usados: ["A", "B"])), .success(FakeMirachAPI.planLanzamiento),
        ])
        await viewModel.refreshPlan()

        await viewModel.refreshPlan()

        #expect(viewModel.bankLimitMessage == nil)
    }

    @Test func theNewBankShowsAfterAnImportCompletes() async {
        let (viewModel, api) = await make([
            .success(Self.free(maximo: 2, usados: ["A"])), .success(Self.free(maximo: 2, usados: ["A", "B"])),
        ])
        await viewModel.refreshPlan()
        #expect(viewModel.bankLimitMessage == nil)
        api.setPreviewResults([.success(SampleData.preview)])
        await viewModel.chooseFile(xlsx)

        await viewModel.uploadAsIs()

        #expect(viewModel.importsCompleted == 1)
        #expect(api.planCalls == 2)
        #expect(viewModel.bankLimitMessage?.contains("Ya usas A y B.") == true)
    }

    @Test func aFailedReadAfterTheImportNeverTurnsTheImportIntoAnError() async {
        let api = FakeMirachAPI()
        api.setPlanResults([.failure(APIError.badStatus(500))])
        api.setPreviewResults([.success(SampleData.preview)])
        let flow = await SubirCartolaViewModel.opened(api: api, staging: FakeCartolaStaging())
        await flow.chooseFile(xlsx)

        await flow.uploadAsIs()

        guard case .exito = flow.state else { Issue.record("expected success, got \(flow.state)"); return }
        #expect(flow.bankLimitMessage == nil)
    }

    @Test func endingTheSessionDropsTheBanks() async {
        let (viewModel, _) = await make([.success(Self.free(maximo: 2, usados: ["A", "B"]))])
        await viewModel.refreshPlan()
        #expect(viewModel.bankLimitMessage != nil)

        viewModel.endSession()

        #expect(viewModel.bankLimitMessage == nil)
    }

    @Test func discardingAFlowKeepsTheBanksForTheNextFile() async {
        let (viewModel, _) = await make([.success(Self.free(maximo: 2, usados: ["A", "B"]))])
        await viewModel.refreshPlan()

        viewModel.discard()

        #expect(viewModel.bankLimitMessage != nil)
    }
}
