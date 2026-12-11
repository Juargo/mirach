import Foundation
import HTTPTypes
import Testing
@testable import Mirach

struct ExportarMovimientosAPITests {
    private let serverURL = URL(string: "https://example.test")!
    private let csv = "\u{FEFF}Fecha;Descripción;Monto\r\n2026-09-02;CAFÉ;-1500\r\n"

    private func transport(_ body: String, type: String, status: HTTPResponse.Status = .ok) -> FakeTransport {
        FakeTransport { _ in
            var response = HTTPResponse(status: status)
            response.headerFields[.contentType] = type
            return (response, body)
        }
    }

    @Test func a200ReturnsTheExactBytesIncludingTheBom() async throws {
        let transport = transport(csv, type: "text/csv; charset=utf-8")
        let api = OpenAPIMirachAPI(serverURL: serverURL, transport: transport)

        let data = try await api.exportarMovimientos()

        #expect(data == Data(csv.utf8))
        #expect(Array(data.prefix(3)) == [0xEF, 0xBB, 0xBF])
        #expect(transport.requests.map(\.path) == ["/api/movimientos/exportar"])
    }

    @Test func aRejectedSessionNotifiesWithTheTokenSent() async {
        let seen = Seen()
        let api = OpenAPIMirachAPI(
            serverURL: serverURL,
            transport: transport(#"{"message":"x","code":"SESION_INVALIDA"}"#, type: "application/json", status: .unauthorized),
            currentToken: { "tok-sent" }, onSessionExpired: { seen.add($0) }
        )

        await #expect(throws: APIError.sessionExpired) { _ = try await api.exportarMovimientos() }

        #expect(seen.tokens == ["tok-sent"])
    }

    @Test func anyOtherStatusIsABadStatus() async {
        let api = OpenAPIMirachAPI(
            serverURL: serverURL, transport: transport("{}", type: "application/json", status: .serviceUnavailable)
        )

        await #expect(throws: APIError.badStatus(503)) { _ = try await api.exportarMovimientos() }
    }
}

private final class Seen: @unchecked Sendable {
    private let lock = NSLock()
    private var _tokens: [String] = []
    var tokens: [String] { lock.withLock { _tokens } }
    func add(_ token: String) { lock.withLock { _tokens.append(token) } }
}
