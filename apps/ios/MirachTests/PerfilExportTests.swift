import Foundation
import Testing
@testable import Mirach

@MainActor
struct PerfilExportTests {
    private let csv = Data("\u{FEFF}Fecha;Descripción\r\n2026-09-02;CAFÉ\r\n".utf8)
    /// 2027-01-01 02:30 UTC is still 2026-12-31 in Santiago.
    private let lateNight = Date(timeIntervalSince1970: 1_798_770_600)

    private func makeRig(
        result: Result<Data, any Error>? = nil
    ) -> (api: FakeMirachAPI, viewModel: PerfilViewModel, store: ExportFileStore) {
        let api = FakeMirachAPI()
        api.exportResultValue = result ?? .success(csv)
        let session = SessionController(
            api: api,
            store: InMemorySessionStore(
                session: Session(token: "tok", userId: "u-1", expiresAt: Date(timeIntervalSince1970: 4_000_000_000))
            )
        )
        let store = ExportFileStore(
            directory: FileManager.default.temporaryDirectory.appendingPathComponent("exports-\(UUID().uuidString)")
        )
        let now = lateNight
        return (api, PerfilViewModel(api: api, session: session, exportStore: store, now: { now }), store)
    }

    @Test func successHandsOverAFileWithTheBytesAsReceivedAndTheUtcDate() async throws {
        let rig = makeRig()
        defer { rig.store.clear() }

        await rig.viewModel.exportData()

        let file = try #require(rig.viewModel.exportedFile)
        #expect(file.url.lastPathComponent == "mirach-movimientos-2027-01-01.csv")
        #expect(try Data(contentsOf: file.url) == csv)
        #expect(rig.viewModel.exportState == .idle)
        #expect(rig.viewModel.exportFailureMessage == nil)
    }

    @Test func closingTheShareSheetDeletesTheFile() async throws {
        let rig = makeRig()
        defer { rig.store.clear() }
        await rig.viewModel.exportData()
        let url = try #require(rig.viewModel.exportedFile?.url)

        rig.viewModel.finishExport()

        #expect(rig.viewModel.exportedFile == nil)
        #expect(!FileManager.default.fileExists(atPath: url.path))
    }

    @Test func startingAnExportRemovesLeftovers() async throws {
        let rig = makeRig()
        defer { rig.store.clear() }
        try FileManager.default.createDirectory(at: rig.store.directory, withIntermediateDirectories: true)
        let leftover = rig.store.directory.appendingPathComponent("mirach-movimientos-2026-01-01.csv")
        try Data("old".utf8).write(to: leftover)

        await rig.viewModel.exportData()

        #expect(!FileManager.default.fileExists(atPath: leftover.path))
        #expect(rig.viewModel.exportedFile != nil)
    }

    @Test func whileDownloadingItIsBusyAndASecondTapSendsNothing() async {
        let rig = makeRig()
        defer { rig.store.clear() }
        let gate = Gate()
        rig.api.exportGate = gate

        let first = Task { await rig.viewModel.exportData() }
        await gate.waitUntilWaiting()
        #expect(rig.viewModel.isExporting)
        await rig.viewModel.exportData()
        await gate.open()
        await first.value

        #expect(rig.api.exportCalls == 1, "one request, not two")
        #expect(!rig.viewModel.isExporting)
    }

    @Test func aNetworkFailureSaysSoAndEnablesTheRowAgain() async {
        let rig = makeRig(result: .failure(URLError(.notConnectedToInternet)))

        await rig.viewModel.exportData()

        #expect(rig.viewModel.exportFailureMessage
            == "No pudimos exportar tus datos. Revisa tu conexión e inténtalo de nuevo.")
        #expect(!rig.viewModel.isExporting)
        #expect(rig.viewModel.exportedFile == nil)
    }

    @Test func anyOtherFailureGivesTheGenericMessage() async {
        let rig = makeRig(result: .failure(APIError.badStatus(500)))

        await rig.viewModel.exportData()

        #expect(rig.viewModel.exportFailureMessage == "No pudimos exportar tus datos. Inténtalo de nuevo.")
        #expect(!rig.viewModel.isExporting)
    }

    @Test func anExpiredSessionShowsNoMessage() async {
        let rig = makeRig(result: .failure(APIError.sessionExpired))

        await rig.viewModel.exportData()

        #expect(rig.viewModel.exportFailureMessage == nil)
        #expect(rig.viewModel.exportState == .idle)
        #expect(rig.viewModel.exportedFile == nil)
    }

    @Test func aNewTapAfterAFailureTriesAgain() async {
        let rig = makeRig(result: .failure(URLError(.timedOut)))
        defer { rig.store.clear() }
        await rig.viewModel.exportData()
        rig.api.exportResultValue = .success(csv)

        await rig.viewModel.exportData()

        #expect(rig.viewModel.exportFailureMessage == nil)
        #expect(rig.viewModel.exportedFile != nil)
        #expect(rig.api.exportCalls == 2)
    }
}
