import Foundation
import HTTPTypes
import Testing
@testable import Mirach

struct MovimientoManualAPITests {
    private let serverURL = URL(string: "https://example.test")!

    private func api(_ transport: FakeTransport) -> OpenAPIMirachAPI {
        OpenAPIMirachAPI(serverURL: serverURL, transport: transport)
    }

    private func created(id: String = "m-1") -> String {
        #"{"id":"\#(id)","fecha":"2026-12-10","descripcion":"Pan","abono":"0","cargo":"1500","bucket":"Necesidades","categoriaId":"c-1","origen":"Manual"}"#
    }

    private func sentBody(_ transport: FakeTransport) throws -> NSDictionary {
        let text = try #require(transport.bodies.first)
        let object = try JSONSerialization.jsonObject(with: Data(text.utf8))
        return try #require(object as? NSDictionary)
    }

    @Test func anExpenseSendsTypeBucketCategoryAndTheAmountAsText() async throws {
        let transport = FakeTransport.json(created(), status: .created)
        let nuevo = MovimientoManualNuevo(
            clase: .gasto(bucket: .deseos, categoriaId: "c-1"), fecha: "2026-12-10", descripcion: "Pan", monto: 1500
        )

        let id = try await api(transport).registrarMovimiento(nuevo)

        #expect(id == "m-1")
        #expect(transport.requests.map(\.method) == [.post])
        #expect(transport.requests.map(\.path) == ["/api/movimientos"])
        #expect(try sentBody(transport) == [
            "tipo": "Gasto", "fecha": "2026-12-10", "descripcion": "Pan", "monto": "1500",
            "bucket": "Deseos", "categoriaId": "c-1",
        ])
    }

    @Test func anIncomeSendsNeitherBucketNorCategory() async throws {
        let transport = FakeTransport.json(created(), status: .created)
        let nuevo = MovimientoManualNuevo(clase: .ingreso, fecha: "2026-12-10", descripcion: "Sueldo", monto: 1_200_000)

        _ = try await api(transport).registrarMovimiento(nuevo)

        #expect(try sentBody(transport) == [
            "tipo": "Ingreso", "fecha": "2026-12-10", "descripcion": "Sueldo", "monto": "1200000",
        ])
    }

    @Test func aRejectedMovementCarriesTheCodeOfTheServer() async {
        let transport = FakeTransport.json(#"{"message":"La fecha no puede ser futura","code":"FECHA_FUTURA"}"#, status: .badRequest)
        let nuevo = MovimientoManualNuevo(clase: .ingreso, fecha: "2999-01-01", descripcion: "x", monto: 1)

        await #expect(throws: MovimientoManualError.rejected(code: "FECHA_FUTURA", message: "La fecha no puede ser futura")) {
            _ = try await api(transport).registrarMovimiento(nuevo)
        }
    }

    @Test func thePlusWallOfTheServerIsPlusRequired() async {
        let transport = FakeTransport.json(#"{"message":"Solo Plus","code":"PLAN_PLUS_REQUERIDO"}"#, status: .forbidden)
        let nuevo = MovimientoManualNuevo(clase: .ingreso, fecha: "2026-12-10", descripcion: "x", monto: 1)

        await #expect(throws: APIError.plusRequired(message: "Solo Plus")) {
            _ = try await api(transport).registrarMovimiento(nuevo)
        }
    }

    @Test func aRejectedSessionWhileSavingNotifiesWithTheTokenSent() async {
        let seen = SeenTokens()
        let transport = FakeTransport.json(#"{"message":"x","code":"SESION_INVALIDA"}"#, status: .unauthorized)
        let api = OpenAPIMirachAPI(
            serverURL: serverURL, transport: transport, currentToken: { "tok-sent" }, onSessionExpired: { seen.add($0) }
        )
        let nuevo = MovimientoManualNuevo(clase: .ingreso, fecha: "2026-12-10", descripcion: "x", monto: 1)

        await #expect(throws: APIError.sessionExpired) { _ = try await api.registrarMovimiento(nuevo) }
        #expect(seen.tokens == ["tok-sent"])
    }

    @Test func deletingSendsDeleteToTheMovementAndSucceedsOn204() async throws {
        let transport = FakeTransport { _ in (HTTPResponse(status: .noContent), nil) }

        try await api(transport).eliminarMovimiento(id: "m-1")

        #expect(transport.requests.map(\.method) == [.delete])
        #expect(transport.requests.map(\.path) == ["/api/movimientos/m-1"])
    }

    @Test func deletingAMovementThatIsGoneIsMovementNotFound() async {
        await #expect(throws: ReclasificarError.movementNotFound) {
            _ = try await api(FakeTransport { _ in (HTTPResponse(status: .notFound), nil) }).eliminarMovimiento(id: "m-1")
        }
    }

    @Test func deletingWithAnUnknownStatusIsABadStatus() async {
        await #expect(throws: APIError.badStatus(500)) {
            _ = try await api(.json("{}", status: .internalServerError)).eliminarMovimiento(id: "m-1")
        }
    }
}

private final class SeenTokens: @unchecked Sendable {
    private let lock = NSLock()
    private var _tokens: [String] = []
    func add(_ token: String) { lock.withLock { _tokens.append(token) } }
    var tokens: [String] { lock.withLock { _tokens } }
}
