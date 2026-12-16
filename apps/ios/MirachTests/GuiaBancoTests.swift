import Foundation
import Testing
@testable import Mirach

/// Screen 17 (S4): the per-bank download guide, copy mirrored by Android.
struct GuiaBancoTests {
    @Test func listsTheFiveBanksInOrder() {
        #expect(GuiaBanco.all.map(\.bank) == ["Banco de Chile", "BancoEstado", "BCI", "Santander", "Itaú"])
    }

    @Test func bancoDeChileSteps() throws {
        #expect(try steps("Banco de Chile") == [
            "Entra a Banco en Línea con tu RUT y clave.",
            "Ve a «Productos» › «Cuentas» › «Consultar» › «Saldos y Movimientos».",
            "Toca el ícono de descarga, arriba a la derecha de la tabla.",
            "Elige «Excel».",
        ])
    }

    @Test func bancoEstadoSteps() throws {
        #expect(try steps("BancoEstado") == [
            "Entra a Banca en Línea con tu RUT y clave.",
            "Ve a «Cuentas» › «Cartola Histórica».",
            "Elige el período y descarga el archivo; si solo aparece PDF, descarga el PDF.",
        ])
    }

    @Test func bciSteps() throws {
        #expect(try steps("BCI") == [
            "Entra a la App Bci con tu clave de internet.",
            "Toca los tres puntos junto a tu cuenta.",
            "Elige «Buscar mi cartola histórica».",
            "Elige el año y el mes, y descárgala.",
        ])
    }

    @Test func santanderSteps() throws {
        #expect(try steps("Santander") == [
            "Entra al sitio privado o a la app con tu RUT y clave.",
            "Busca «Cartola de Cuenta Corriente».",
            "Elige el período y descarga el archivo; si solo aparece PDF, descarga el PDF.",
        ])
    }

    @Test func itauSteps() throws {
        #expect(try steps("Itaú") == [
            "Entra a Banco en Línea de itau.cl con tu RUT y clave.",
            "Busca «Cartola histórica».",
            "Elige «Cuenta corriente» y el período.",
            "Descarga el PDF.",
        ])
    }

    @Test func theEmptyScreenExposesTheOptionalEntry() {
        #expect(SubirCartolaViewModel.guideLink == "¿Cómo descargo mi cartola?")
    }

    private func steps(_ bank: String) throws -> [String] {
        try #require(GuiaBanco.all.first { $0.bank == bank }).steps
    }

    // MARK: guia_banco_abierta (S4)

    @Test func openingAGuideNamesTheBankAndTheOrigin() {
        let guide = GuiaBanco.all[2]
        #expect(guide.openedEvent(from: .ayuda) == .guiaBancoAbierta(banco: "BCI", origen: .ayuda))
        #expect(guide.openedEvent(from: .subirCartola) == .guiaBancoAbierta(banco: "BCI", origen: .subirCartola))
    }

    @Test func everyGuideBankIsOnTheContractList() async throws {
        for guide in GuiaBanco.all {
            let transport = FakeTransport.json("", status: .noContent)
            let api = OpenAPIMirachAPI(
                serverURL: URL(string: "https://example.test")!, transport: transport,
                currentToken: { "tok" }, onSessionExpired: { _ in }
            )

            try await api.enviarEvento(guide.openedEvent(from: .ayuda), ocurridoEn: .now)

            #expect(transport.requests.count == 1, "\(guide.bank) is not in the contract")
        }
    }

    @Test func aFailedSendIsSwallowed() async {
        let api = FakeMirachAPI()
        api.setTeSirvioResult(.failure(URLError(.notConnectedToInternet)))

        await api.registrar(GuiaBanco.all[0].openedEvent(from: .subirCartola))

        #expect(api.eventosSent == [.guiaBancoAbierta(banco: "Banco de Chile", origen: .subirCartola)])
    }
}
