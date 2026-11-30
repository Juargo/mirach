import Foundation
import HTTPTypes
import Testing
@testable import Mirach

/// 403 `PLAN_PLUS_REQUERIDO` (S9, S14, S15): every route the app calls whose contract declares it
/// answers one `APIError.plusRequired`; a 403 with another code keeps the meaning it had.
struct PlusRequeridoAPITests {
    private let serverURL = URL(string: "https://example.test")!
    private static let message = "Esta función es parte de Mirach Plus."
    private static let body = #"{"code":"PLAN_PLUS_REQUERIDO","message":"\#(message)"}"#

    private func makeAPI(_ transport: FakeTransport, expired: @escaping @Sendable (String) -> Void = { _ in }) -> OpenAPIMirachAPI {
        OpenAPIMirachAPI(serverURL: serverURL, transport: transport, currentToken: { "tok" }, onSessionExpired: expired)
    }

    private func stagedFile() throws -> CartolaFile {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString)-cartola.xlsx")
        try Data("FILE-BYTES".utf8).write(to: url)
        return CartolaFile(url: url, filename: "cartola.xlsx", byteCount: 10)
    }

    /// Every call of the app that can answer the Plus 403, by route.
    enum Route: String, CaseIterable, CustomTestStringConvertible {
        case resumen, bucketDetalle, parecidos, ingresosMes, preview, commit, crearCategoria
        case actualizarCategoria, eliminarCategoria, crearPatron, crearPatronMover, vistaPreviaPatron
        case actualizarPatron, eliminarPatron, reclasificarAParecidos, guardarPerfil

        var testDescription: String { rawValue }
    }

    private func call(_ route: Route, on api: OpenAPIMirachAPI) async throws {
        let periodo = Periodo("2026-01")!
        switch route {
        case .resumen: _ = try await api.resumen(periodo: periodo)
        case .bucketDetalle: _ = try await api.bucketDetalle(bucket: .necesidades, periodo: periodo)
        case .parecidos: _ = try await api.parecidos(transaccionId: "t-1", categoriaId: "c-1", periodo: periodo)
        case .ingresosMes: _ = try await api.ingresosMes(periodo: periodo)
        case .preview: _ = try await api.previewIngesta(file: stagedFile(), password: nil)
        case .commit: _ = try await api.commitIngesta(file: stagedFile(), password: nil, edits: [])
        case .crearCategoria:
            _ = try await api.crearCategoria(NuevaCategoria(nombre: "X", bucket: .deseos, patron: nil))
        case .actualizarCategoria: _ = try await api.actualizarCategoria(id: "c-1", cambios: CategoriaCambios(nombre: "X"))
        case .eliminarCategoria: try await api.eliminarCategoria(id: "c-1")
        case .crearPatron: _ = try await api.crearPatron(categoriaId: "c-1", patron: "x", matchType: .contains)
        case .crearPatronMover: _ = try await api.crearPatron(categoriaId: "c-1", patron: "x", moverDelPeriodo: periodo)
        case .vistaPreviaPatron: _ = try await api.vistaPreviaPatron(categoriaId: "c-1", patron: "x")
        case .actualizarPatron: _ = try await api.actualizarPatron(id: "p-1", cambios: PatronCambios(patron: "x"))
        case .eliminarPatron: try await api.eliminarPatron(id: "p-1")
        case .reclasificarAParecidos:
            _ = try await api.reclasificar(transaccionId: "t-1", categoriaId: "c-1", aplicarAParecidos: periodo)
        case .guardarPerfil: _ = try await api.guardarPerfilPresupuesto(.p50_30_20)
        }
    }

    // MARK: the Plus 403

    @Test(arguments: Route.allCases)
    func thePlusAnswerBecomesItsOwnErrorWithTheServersMessage(route: Route) async {
        let transport = FakeTransport.json(Self.body, status: .forbidden)

        await #expect(throws: APIError.plusRequired(message: Self.message)) {
            try await call(route, on: makeAPI(transport))
        }
    }

    @Test(arguments: Route.allCases)
    func thePlusAnswerIsNotASessionExpiry(route: Route) async {
        let expiry = Expiry()
        let transport = FakeTransport.json(Self.body, status: .forbidden)

        _ = try? await call(route, on: makeAPI(transport, expired: { expiry.fire($0) }))

        #expect(expiry.tokens.isEmpty)
    }

    // MARK: the other 403s keep their meaning

    @Test func aSystemCategoryStillAnswers403AsProtectedOnUpdateAndDelete() async {
        let transport = FakeTransport.json(#"{"code":"CATEGORIA_INTERNA","message":"x"}"#, status: .forbidden)

        await #expect(throws: CategoriaError.isInternal) { try await call(.actualizarCategoria, on: makeAPI(transport)) }
        await #expect(throws: CategoriaError.isInternal) { try await call(.eliminarCategoria, on: makeAPI(transport)) }
    }

    @Test(arguments: [Route.crearPatron, .crearPatronMover, .vistaPreviaPatron, .actualizarPatron])
    func aSystemCategoryStillRejectsPatternsWithTheServersMessage(route: Route) async {
        let transport = FakeTransport.json(#"{"code":"CATEGORIA_INTERNA","message":"Desconocido no acepta patrones."}"#, status: .forbidden)

        await #expect(throws: PatronError.rejected(message: "Desconocido no acepta patrones.")) {
            try await call(route, on: makeAPI(transport))
        }
    }

    @Test func aForbiddenReclassifyOfAnotherCodeStaysAGenericStatus() async {
        let transport = FakeTransport.json(#"{"code":"CATEGORIA_INTERNA","message":"x"}"#, status: .forbidden)

        await #expect(throws: APIError.badStatus(403)) { try await call(.reclasificarAParecidos, on: makeAPI(transport)) }
    }

    private final class Expiry: @unchecked Sendable {
        private let lock = NSLock()
        private var _tokens: [String] = []
        func fire(_ token: String) { lock.withLock { _tokens.append(token) } }
        var tokens: [String] { lock.withLock { _tokens } }
    }
}
