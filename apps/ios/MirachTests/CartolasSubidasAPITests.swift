import Foundation
import HTTPTypes
import Testing
@testable import Mirach

/// `GET /api/ingestas` and `DELETE /api/ingestas/{id}` through the real generated client.
struct CartolasSubidasAPITests {
    private let serverURL = URL(string: "https://example.test")!

    private final class Expiry: @unchecked Sendable {
        private let lock = NSLock()
        private var _tokens: [String] = []
        func fire(_ token: String) { lock.withLock { _tokens.append(token) } }
        var tokens: [String] { lock.withLock { _tokens } }
    }

    private func api(_ transport: FakeTransport, expiry: Expiry = Expiry()) -> OpenAPIMirachAPI {
        OpenAPIMirachAPI(
            serverURL: serverURL, transport: transport,
            currentToken: { "tok-sent" }, onSessionExpired: { expiry.fire($0) }
        )
    }

    private func item(
        id: String = "g-1", banco: String? = "Banco de Chile", archivo: String = "cartola.xlsx",
        estado: String = "PROCESADA", motivo: String? = nil, fecha: String = "2026-10-03T14:20:00.000Z", total: Int = 37
    ) -> String {
        let bank = banco.map { #""\#($0)""# } ?? "null"
        let reason = motivo.map { #""\#($0)""# } ?? "null"
        return #"{"id":"\#(id)","banco":\#(bank),"nombreArchivo":"\#(archivo)","estado":"\#(estado)","motivoFallo":\#(reason),"fecha":"\#(fecha)","totalTransacciones":\#(total)}"#
    }

    private func body(_ items: [String]) -> String { #"{"ingestas":[\#(items.joined(separator: ","))]}"# }

    @Test func mapsAProcessedImportWithItsCount() async throws {
        let list = try await api(.json(body([item()]))).cartolasSubidas()

        let cartola = try #require(list.first)
        #expect(cartola.id == "g-1")
        #expect(cartola.banco == "Banco de Chile")
        #expect(cartola.nombreArchivo == "cartola.xlsx")
        #expect(cartola.estado == .procesada)
        #expect(cartola.motivoFallo == nil)
        #expect(cartola.totalTransacciones == 37)
        #expect(cartola.fecha == Date(timeIntervalSince1970: 1_791_037_200))
    }

    @Test func theDateIsReadAsUTC() async throws {
        let list = try await api(.json(body([item(fecha: "2026-10-03T00:00:00.000Z")]))).cartolasSubidas()

        #expect(list[0].fecha == Date(timeIntervalSince1970: 1_790_985_600))
        #expect(Format.shortDate(list[0].fecha) == "3 oct")
    }

    @Test func aFailedImportKeepsItsReasonAndAnUnresolvedBankIsNil() async throws {
        let list = try await api(.json(body([
            item(id: "g-2", banco: nil, archivo: "raro.pdf", estado: "FALLIDA", motivo: "Formato no reconocido", total: 0)
        ]))).cartolasSubidas()

        let cartola = try #require(list.first)
        #expect(cartola.estado == .fallida)
        #expect(cartola.banco == nil)
        #expect(cartola.motivoFallo == "Formato no reconocido")
    }

    @Test func keepsTheServerOrderAndAnEmptyListIsEmpty() async throws {
        let list = try await api(.json(body([item(id: "g-9"), item(id: "g-3"), item(id: "g-5")]))).cartolasSubidas()
        #expect(list.map(\.id) == ["g-9", "g-3", "g-5"])

        #expect(try await api(.json(body([]))).cartolasSubidas().isEmpty)
    }

    @Test func aMalformedDateIsRejectedInsteadOfShownWrong() async {
        await #expect(throws: DecodingError.self) {
            _ = try await api(.json(body([item(fecha: "ayer")]))).cartolasSubidas()
        }
    }

    @Test func listingMapsErrors() async {
        let expiry = Expiry()
        let unauthorized = FakeTransport.json(#"{"message":"x","code":"SESION_INVALIDA"}"#, status: .unauthorized)
        await #expect(throws: APIError.sessionExpired) { _ = try await api(unauthorized, expiry: expiry).cartolasSubidas() }
        #expect(expiry.tokens == ["tok-sent"])

        await #expect(throws: APIError.badStatus(503)) {
            _ = try await api(.json("{}", status: .serviceUnavailable)).cartolasSubidas()
        }
        await #expect(throws: URLError.self) { _ = try await api(.failing(URLError(.timedOut))).cartolasSubidas() }
    }

    // MARK: DELETE

    @Test func deleteSendsTheIdInThePathWithTheDeleteMethod() async throws {
        let transport = FakeTransport { _ in (HTTPResponse(status: .noContent), nil) }

        try await api(transport).eliminarCartola(id: "g-1")

        #expect(transport.requests.first?.method == .delete)
        #expect(transport.requests.first?.path == "/api/ingestas/g-1")
    }

    @Test func aMissingImportIsTypedSoTheScreenCanDropItFromTheList() async {
        let transport = FakeTransport { _ in (HTTPResponse(status: .notFound), nil) }

        await #expect(throws: EliminarCartolaError.notFound) { try await api(transport).eliminarCartola(id: "g-1") }
    }

    @Test func deleteMapsSessionAndServerFailures() async {
        let expiry = Expiry()
        let unauthorized = FakeTransport.json(#"{"message":"x","code":"SESION_INVALIDA"}"#, status: .unauthorized)
        await #expect(throws: APIError.sessionExpired) { try await api(unauthorized, expiry: expiry).eliminarCartola(id: "g-1") }
        #expect(expiry.tokens == ["tok-sent"])

        await #expect(throws: APIError.badStatus(500)) {
            try await api(.json("{}", status: .internalServerError)).eliminarCartola(id: "g-1")
        }
    }
}

/// `GET /api/ingestas/{id}` through the real generated client.
struct CartolaDetalleAPITests {
    private let serverURL = URL(string: "https://example.test")!

    private final class Expiry: @unchecked Sendable {
        private let lock = NSLock()
        private var _tokens: [String] = []
        func fire(_ token: String) { lock.withLock { _tokens.append(token) } }
        var tokens: [String] { lock.withLock { _tokens } }
    }

    private func api(_ transport: FakeTransport, expiry: Expiry = Expiry()) -> OpenAPIMirachAPI {
        OpenAPIMirachAPI(
            serverURL: serverURL, transport: transport,
            currentToken: { "tok-sent" }, onSessionExpired: { expiry.fire($0) }
        )
    }

    private func movement(
        id: String, cargo: String, abono: String, categoria: String? = nil,
        ignorado: Bool = false, sobregiro: Bool = false, traspaso: Bool = false
    ) -> String {
        let category = categoria.map { #"{"id":"c-1","nombre":"\#($0)"}"# } ?? "null"
        return #"{"id":"\#(id)","fecha":"2026-10-03T00:00:00.000Z","descripcion":"MOV \#(id)","cargo":"\#(cargo)","abono":"\#(abono)","banco":"Banco de Chile","tipoCuenta":"CORRIENTE","numeroCuenta":"123","bucket":"Deseos","categoria":\#(category),"ignorado":\#(ignorado),"sobregiro":\#(sobregiro),"traspaso":\#(traspaso)}"#
    }

    private func body(
        estado: String = "PROCESADA", motivo: String? = nil, desde: String? = "2026-10-01T00:00:00.000Z",
        hasta: String? = "2026-10-03T00:00:00.000Z", cargos: String = "118500", abonos: String = "1650000", items: [String]
    ) -> String {
        let reason = motivo.map { #""\#($0)""# } ?? "null"
        let from = desde.map { #""\#($0)""# } ?? "null"
        let to = hasta.map { #""\#($0)""# } ?? "null"
        return #"{"ingesta":{"id":"g-1","banco":"Banco de Chile","nombreArchivo":"cartola.xlsx","estado":"\#(estado)","motivoFallo":\#(reason),"fecha":"2026-10-03T14:20:00.000Z","totalTransacciones":\#(items.count)},"resumen":{"desde":\#(from),"hasta":\#(to),"totalCargos":"\#(cargos)","totalAbonos":"\#(abonos)"},"transacciones":[\#(items.joined(separator: ","))]}"#
    }

    @Test func mapsTheImportItsSummaryAndItsMovements() async throws {
        let transport = FakeTransport.json(body(items: [
            movement(id: "t-1", cargo: "118500", abono: "0", categoria: "Restaurantes"),
            movement(id: "t-2", cargo: "0", abono: "1650000", traspaso: true),
        ]))

        let detalle = try await api(transport).cartolaDetalle(id: "g-1")

        #expect(transport.requests.first?.method == .get)
        #expect(transport.requests.first?.path == "/api/ingestas/g-1")
        #expect(detalle.cartola.id == "g-1")
        #expect(detalle.cartola.estado == .procesada)
        #expect(detalle.cartola.totalTransacciones == 2)
        #expect(detalle.resumen.desde == Date(timeIntervalSince1970: 1_790_812_800))
        #expect(detalle.resumen.hasta == Date(timeIntervalSince1970: 1_790_985_600))
        #expect(detalle.resumen.totalCargos == 118_500)
        #expect(detalle.resumen.totalAbonos == 1_650_000)
        let spend = detalle.movimientos[0]
        #expect(spend.monto == 118_500 && !spend.esIngreso && spend.categoria == "Restaurantes")
        let income = detalle.movimientos[1]
        #expect(income.monto == 1_650_000 && income.esIngreso && income.categoria == nil && income.traspaso)
    }

    @Test func keepsTheMarksOfAMovement() async throws {
        let detalle = try await api(.json(body(items: [
            movement(id: "t-1", cargo: "0", abono: "500", ignorado: true, sobregiro: true)
        ]))).cartolaDetalle(id: "g-1")

        #expect(detalle.movimientos[0].ignorado)
        #expect(detalle.movimientos[0].sobregiro)
        #expect(!detalle.movimientos[0].traspaso)
    }

    @Test func aFailedImportHasNoMovementsNoPeriodAndItsReason() async throws {
        let detalle = try await api(.json(body(
            estado: "FALLIDA", motivo: "Formato no reconocido", desde: nil, hasta: nil, cargos: "0", abonos: "0", items: []
        ))).cartolaDetalle(id: "g-1")

        #expect(detalle.cartola.estado == .fallida)
        #expect(detalle.cartola.motivoFallo == "Formato no reconocido")
        #expect(detalle.resumen.desde == nil && detalle.resumen.hasta == nil)
        #expect(detalle.movimientos.isEmpty)
    }

    @Test func aMissingImportIsTyped() async {
        let transport = FakeTransport { _ in (HTTPResponse(status: .notFound), nil) }

        await #expect(throws: CartolaDetalleError.notFound) { try await api(transport).cartolaDetalle(id: "g-1") }
    }

    @Test func aFractionalAmountIsRefusedNeverRounded() async {
        await #expect(throws: DecodingError.self) {
            _ = try await api(.json(body(cargos: "10.5", items: []))).cartolaDetalle(id: "g-1")
        }
    }

    @Test func sessionAndServerFailuresAreMapped() async {
        let expiry = Expiry()
        let unauthorized = FakeTransport.json(#"{"message":"x","code":"SESION_INVALIDA"}"#, status: .unauthorized)
        await #expect(throws: APIError.sessionExpired) { _ = try await api(unauthorized, expiry: expiry).cartolaDetalle(id: "g-1") }
        #expect(expiry.tokens == ["tok-sent"])

        await #expect(throws: APIError.badStatus(500)) {
            _ = try await api(.json("{}", status: .internalServerError)).cartolaDetalle(id: "g-1")
        }
        await #expect(throws: URLError.self) { _ = try await api(.failing(URLError(.timedOut))).cartolaDetalle(id: "g-1") }
    }
}
