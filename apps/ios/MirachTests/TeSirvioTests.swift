import Foundation
import Testing
@testable import Mirach

/// SOP-03: the «¿Te sirvió este resumen?» card, once per confirmed import.
@MainActor
struct TeSirvioViewModelTests {
    private func make(
        handled: Set<String> = [], failing: Bool = false
    ) -> (ResumenViewModel, FakeMirachAPI, InMemoryTeSirvioHandledStore) {
        let api = FakeMirachAPI(resumenResult: .success(SampleData.mes("2026-09")))
        if failing { api.setTeSirvioResult(.failure(URLError(.notConnectedToInternet))) }
        let store = InMemoryTeSirvioHandledStore(handled: handled)
        return (ResumenViewModel(api: api, handledStore: store), api, store)
    }

    @Test func theCardShowsAfterAConfirmedImportNotYetHandled() {
        let (viewModel, _, _) = make()
        viewModel.importConfirmed(ingestaId: "i-1")
        #expect(viewModel.teSirvioIngestaId == "i-1")
    }

    @Test func theCardIsHiddenWhenNoImportWasConfirmed() {
        let (viewModel, _, _) = make()
        viewModel.importConfirmed(ingestaId: nil)
        #expect(viewModel.teSirvioIngestaId == nil)
    }

    @Test func anAlreadyHandledImportDoesNotShowTheCard() {
        let (viewModel, _, _) = make(handled: ["i-1"])
        viewModel.importConfirmed(ingestaId: "i-1")
        #expect(viewModel.teSirvioIngestaId == nil)
    }

    @Test func yesSendsOneEventHidesTheCardAndRecordsTheImport() async {
        let (viewModel, api, store) = make()
        viewModel.importConfirmed(ingestaId: "i-1")

        await viewModel.answerTeSirvio(.si)

        #expect(api.teSirvioSent == [.si])
        #expect(viewModel.teSirvioIngestaId == nil)
        #expect(store.isHandled(ingestaId: "i-1"))
    }

    @Test func noSendsOneEventHidesTheCardAndRecordsTheImport() async {
        let (viewModel, api, store) = make()
        viewModel.importConfirmed(ingestaId: "i-1")

        await viewModel.answerTeSirvio(.no)

        #expect(api.teSirvioSent == [.no])
        #expect(viewModel.teSirvioIngestaId == nil)
        #expect(store.isHandled(ingestaId: "i-1"))
    }

    @Test func dismissingSendsNothingHidesTheCardAndRecordsTheImport() {
        let (viewModel, api, store) = make()
        viewModel.importConfirmed(ingestaId: "i-1")

        viewModel.dismissTeSirvio()

        #expect(api.teSirvioSent.isEmpty)
        #expect(viewModel.teSirvioIngestaId == nil)
        #expect(store.isHandled(ingestaId: "i-1"))
    }

    @Test func aFailedSendStillHidesTheCardAndRecordsTheImport() async {
        let (viewModel, api, store) = make(failing: true)
        viewModel.importConfirmed(ingestaId: "i-1")

        await viewModel.answerTeSirvio(.si)

        #expect(api.teSirvioSent == [.si])
        #expect(viewModel.teSirvioIngestaId == nil)
        #expect(store.isHandled(ingestaId: "i-1"))
    }

    @Test func answeringTwiceSendsOnlyOneEvent() async {
        let (viewModel, api, _) = make()
        viewModel.importConfirmed(ingestaId: "i-1")

        await viewModel.answerTeSirvio(.si)
        await viewModel.answerTeSirvio(.no)

        #expect(api.teSirvioSent == [.si])
    }
}

struct TeSirvioStoreTests {
    private func scratch() -> URL {
        FileManager.default.temporaryDirectory.appending(path: "te-sirvio-\(UUID().uuidString)")
    }

    @Test func theFileStoreRoundTripsHandledImportsAcrossInstances() {
        let directory = scratch()
        defer { try? FileManager.default.removeItem(at: directory) }
        let first = FileTeSirvioHandledStore(directory: directory)
        #expect(!first.isHandled(ingestaId: "i-1"))

        first.markHandled(ingestaId: "i-1")
        first.markHandled(ingestaId: "i-2")

        let second = FileTeSirvioHandledStore(directory: directory)
        #expect(second.isHandled(ingestaId: "i-1"))
        #expect(second.isHandled(ingestaId: "i-2"))
        #expect(!second.isHandled(ingestaId: "i-3"))
    }
}

struct EventosAPITests {
    private func makeAPI(_ transport: FakeTransport) -> OpenAPIMirachAPI {
        OpenAPIMirachAPI(
            serverURL: URL(string: "https://example.test")!, transport: transport,
            currentToken: { "tok" }, onSessionExpired: { _ in }
        )
    }

    @Test func theAnswerIsPostedAsOneRespuestaTeSirvioEvent() async throws {
        let transport = FakeTransport.json("", status: .noContent)

        try await makeAPI(transport).enviarEvento(.respuestaTeSirvio(.no), ocurridoEn: Date(timeIntervalSince1970: 0))

        #expect(transport.requests.first?.path == "/api/eventos")
        let body = try #require(transport.bodies.first)
        let json = try #require(try JSONSerialization.jsonObject(with: Data(body.utf8)) as? [String: [[String: Any]]])
        let evento = try #require(json["eventos"]?.first)
        #expect(json["eventos"]?.count == 1)
        #expect(evento["nombre"] as? String == "respuesta_te_sirvio")
        #expect((evento["propiedades"] as? [String: String]) == ["respuesta": "no"])
        #expect(evento["ocurridoEn"] as? String == "1970-01-01T00:00:00Z")
    }

    @Test func aBadRequestIsReportedAsABadStatus() async {
        let transport = FakeTransport.json(#"{"code":"BODY_INVALIDO","message":"x"}"#, status: .badRequest)
        await #expect(throws: APIError.badStatus(400)) {
            try await makeAPI(transport).enviarEvento(.respuestaTeSirvio(.si), ocurridoEn: .now)
        }
    }

    @Test func eachAppEventIsPostedWithItsNameAndProperties() async throws {
        let cases: [(EventoProducto, String, [String: AnyHashable])] = [
            (.resumenVisto(conDatos: true), "resumen_visto", ["conDatos": true]),
            (.resumenVisto(conDatos: false), "resumen_visto", ["conDatos": false]),
            (.onboardingPaso(.ingreso), "onboarding_paso", ["paso": "ingreso"]),
            (.onboardingPaso(.perfil), "onboarding_paso", ["paso": "perfil"]),
            (.onboardingPaso(.cartola), "onboarding_paso", ["paso": "cartola"]),
            (.guiaBancoAbierta(banco: "Itaú", origen: .ayuda), "guia_banco_abierta",
             ["banco": "Itaú", "origen": "ayuda"]),
            (.guiaBancoAbierta(banco: "Banco de Chile", origen: .subirCartola), "guia_banco_abierta",
             ["banco": "Banco de Chile", "origen": "subir_cartola"]),
        ]
        for (evento, nombre, propiedades) in cases {
            let transport = FakeTransport.json("", status: .noContent)

            try await makeAPI(transport).enviarEvento(evento, ocurridoEn: Date(timeIntervalSince1970: 0))

            #expect(transport.requests.first?.path == "/api/eventos")
            let body = try #require(transport.bodies.first)
            let json = try #require(try JSONSerialization.jsonObject(with: Data(body.utf8)) as? [String: [[String: Any]]])
            let sent = try #require(json["eventos"]?.first)
            #expect(json["eventos"]?.count == 1)
            #expect(sent["nombre"] as? String == nombre)
            #expect(sent["ocurridoEn"] as? String == "1970-01-01T00:00:00Z")
            #expect((sent["propiedades"] as? [String: AnyHashable]) == propiedades)
        }
    }

    @Test func aBankOutsideTheContractListIsNotSent() async throws {
        let transport = FakeTransport.json("", status: .noContent)

        try await makeAPI(transport).enviarEvento(
            .guiaBancoAbierta(banco: "Otro", origen: .ayuda), ocurridoEn: .now
        )

        #expect(transport.requests.isEmpty)
    }
}
