import Foundation
import HTTPTypes
import Testing
@testable import Mirach

/// `GET /api/traspasos/sugeridos`, `POST /api/traspasos`, `DELETE /api/traspasos/{id}` and
/// `POST /api/traspasos/descartados` (rule 4), plus the `traspaso` flag of the rows that carry it.
struct TraspasosAPITests {
    private let serverURL = URL(string: "https://example.test")!
    private let sept = Periodo("2026-09")!

    private func api(_ transport: FakeTransport) -> OpenAPIMirachAPI {
        OpenAPIMirachAPI(serverURL: serverURL, transport: transport)
    }

    private func side(
        id: String, fecha: String = "2026-09-02T00:00:00.000Z", descripcion: String = "TRANSF A CTA PROPIA",
        monto: String = "300000", origen: String = "Banco de Chile"
    ) -> String {
        #"{"id":"\#(id)","fecha":"\#(fecha)","descripcion":"\#(descripcion)","monto":"\#(monto)","origen":"\#(origen)"}"#
    }

    private func suggestions(_ pairs: [String]? = nil, periodo: String = "2026-09") -> String {
        let list = (pairs ?? [#"{"cargo":\#(side(id: "c-1")),"abono":\#(side(id: "a-1", origen: "BancoEstado"))}"#])
        return #"{"periodo":"\#(periodo)","sugerencias":[\#(list.joined(separator: ","))]}"#
    }

    // MARK: S6 suggestions

    @Test func mapsEachPairWithBothSidesAndExactMoney() async throws {
        let result = try await api(.json(suggestions())).traspasosSugeridos(periodo: sept)

        #expect(result.periodo == sept)
        let pair = try #require(result.sugerencias.first)
        #expect(pair.cargo == LadoTraspaso(
            id: "c-1", fecha: Date(timeIntervalSince1970: 1_788_307_200), descripcion: "TRANSF A CTA PROPIA",
            origen: "Banco de Chile", monto: 300_000
        ))
        #expect(pair.abono.id == "a-1")
        #expect(pair.abono.origen == "BancoEstado")
        #expect(pair.id == "c-1|a-1")
    }

    @Test func keepsMoneyBeyondDoublePrecisionAndTheServerOrder() async throws {
        let result = try await api(.json(suggestions([
            #"{"cargo":\#(side(id: "c-9", monto: "9007199254740993")),"abono":\#(side(id: "a-9", monto: "9007199254740993"))}"#,
            #"{"cargo":\#(side(id: "c-1")),"abono":\#(side(id: "a-1"))}"#,
        ]))).traspasosSugeridos(periodo: sept)

        #expect(result.sugerencias.map(\.cargo.id) == ["c-9", "c-1"])
        #expect(result.sugerencias[0].cargo.monto == 9_007_199_254_740_993)
    }

    @Test func aMonthWithNothingToReviewHasNoPairs() async throws {
        let result = try await api(.json(suggestions([]))).traspasosSugeridos(periodo: sept)

        #expect(result.sugerencias.isEmpty)
    }

    @Test func asksForTheMonthByItsApiValueOrLeavesItOut() async throws {
        let withMonth = FakeTransport.json(suggestions())
        _ = try await api(withMonth).traspasosSugeridos(periodo: sept)
        let without = FakeTransport.json(suggestions())
        _ = try await api(without).traspasosSugeridos(periodo: nil)

        #expect(withMonth.requests.map(\.path) == ["/api/traspasos/sugeridos?periodo=2026-09"])
        #expect(without.requests.map(\.path) == ["/api/traspasos/sugeridos"])
    }

    @Test func rejectsBodiesTheAppCannotTrust() async {
        let broken = [
            suggestions(periodo: "septiembre"),
            suggestions([#"{"cargo":\#(side(id: "c-1", monto: "12,5")),"abono":\#(side(id: "a-1"))}"#]),
            suggestions([#"{"cargo":\#(side(id: "c-1")),"abono":\#(side(id: "a-1", monto: "1e3"))}"#]),
            suggestions([#"{"cargo":\#(side(id: "c-1", fecha: "ayer")),"abono":\#(side(id: "a-1"))}"#]),
        ]
        for text in broken {
            await #expect(throws: DecodingError.self) {
                _ = try await api(.json(text)).traspasosSugeridos(periodo: sept)
            }
        }
    }

    @Test func aMonthOutsideTheFreePlanAsksForPlus() async {
        let transport = FakeTransport.json(
            #"{"message":"Esta función es parte de Mirach Plus.","code":"PLAN_PLUS_REQUERIDO"}"#, status: .forbidden
        )

        await #expect(throws: APIError.plusRequired(message: "Esta función es parte de Mirach Plus.")) {
            _ = try await api(transport).traspasosSugeridos(periodo: sept)
        }
    }

    @Test func aRejectedSessionNotifiesWithTheTokenSent() async {
        let seen = SeenTokens()
        let transport = FakeTransport.json(#"{"message":"x","code":"SESION_INVALIDA"}"#, status: .unauthorized)
        let api = OpenAPIMirachAPI(
            serverURL: serverURL, transport: transport,
            currentToken: { "tok-sent" }, onSessionExpired: { seen.add($0) }
        )

        await #expect(throws: APIError.sessionExpired) { _ = try await api.traspasosSugeridos(periodo: sept) }
        await #expect(throws: APIError.sessionExpired) { _ = try await api.confirmarTraspaso(cargoId: "c", abonoId: "a") }
        await #expect(throws: APIError.sessionExpired) { try await api.deshacerTraspaso(id: "tr-1") }
        await #expect(throws: APIError.sessionExpired) { try await api.descartarTraspaso(cargoId: "c", abonoId: "a") }
        #expect(seen.tokens == ["tok-sent", "tok-sent", "tok-sent", "tok-sent"])
    }

    // MARK: S1 confirm, undo, discard

    @Test func confirmingSendsBothIdsAndAnswersTheTransferId() async throws {
        let transport = FakeTransport.json(#"{"id":"tr-7"}"#, status: .created)

        let id = try await api(transport).confirmarTraspaso(cargoId: "c-1", abonoId: "a-1")

        #expect(id == "tr-7")
        #expect(transport.requests.map(\.path) == ["/api/traspasos"])
        #expect(transport.requests.first?.method == .post)
        let sent = try JSONSerialization.jsonObject(with: Data(transport.bodies[0].utf8)) as? [String: String]
        #expect(sent == ["cargoId": "c-1", "abonoId": "a-1"])
    }

    @Test func confirmingNamesTheAnswersTheCatalogKnows() async {
        let cases: [(HTTPResponse.Status, TraspasoError)] = [
            (.badRequest, .criteriaNotMet), (.notFound, .movementNotFound), (.conflict, .alreadyInTransfer),
        ]
        for (status, expected) in cases {
            let transport = FakeTransport.json(#"{"message":"x"}"#, status: status)
            await #expect(throws: expected) { _ = try await api(transport).confirmarTraspaso(cargoId: "c", abonoId: "a") }
        }
    }

    @Test func undoingDeletesTheTransferById() async throws {
        let transport = FakeTransport.json("", status: .noContent)

        try await api(transport).deshacerTraspaso(id: "tr-7")

        #expect(transport.requests.map(\.path) == ["/api/traspasos/tr-7"])
        #expect(transport.requests.first?.method == .delete)
    }

    @Test func undoingATransferThatIsGoneSaysSo() async {
        let transport = FakeTransport.json(#"{"message":"x"}"#, status: .notFound)

        await #expect(throws: TraspasoError.movementNotFound) { try await api(transport).deshacerTraspaso(id: "tr-7") }
    }

    @Test func discardingSendsBothIdsToTheDiscardedList() async throws {
        let transport = FakeTransport.json("", status: .noContent)

        try await api(transport).descartarTraspaso(cargoId: "c-1", abonoId: "a-1")

        #expect(transport.requests.map(\.path) == ["/api/traspasos/descartados"])
        #expect(transport.requests.first?.method == .post)
        let sent = try JSONSerialization.jsonObject(with: Data(transport.bodies[0].utf8)) as? [String: String]
        #expect(sent == ["cargoId": "c-1", "abonoId": "a-1"])
    }

    @Test func discardingNamesTheAnswersTheCatalogKnows() async {
        let cases: [(HTTPResponse.Status, TraspasoError)] = [(.badRequest, .criteriaNotMet), (.notFound, .movementNotFound)]
        for (status, expected) in cases {
            let transport = FakeTransport.json(#"{"message":"x"}"#, status: status)
            await #expect(throws: expected) { try await api(transport).descartarTraspaso(cargoId: "c", abonoId: "a") }
        }
    }

    @Test func aServerErrorKeepsItsStatus() async {
        let transport = FakeTransport.json(#"{"message":"x"}"#, status: .serviceUnavailable)

        await #expect(throws: APIError.badStatus(503)) { _ = try await api(transport).confirmarTraspaso(cargoId: "c", abonoId: "a") }
    }

    // MARK: S3 the flag on the rows

    private func ingresosBody(traspaso: Bool) -> String {
        #"{"fechaInicio":"2026-09-01","fechaFin":"2026-09-30","total":"0","conteo":1,"transacciones":[{"id":"i-1","fecha":"2026-09-02T00:00:00.000Z","descripcion":"ABONO","origen":"BancoEstado","monto":"300000","ignorado":false,"sobregiro":false,"traspaso":\#(traspaso)}]}"#
    }

    @Test func theTransferFlagOfAnIncomeIsMapped() async throws {
        let marked = try await api(.json(ingresosBody(traspaso: true))).ingresosMes(periodo: sept)
        let plain = try await api(.json(ingresosBody(traspaso: false))).ingresosMes(periodo: sept)

        #expect(marked.transacciones.map(\.traspaso) == [true])
        #expect(marked.transacciones[0].outsideTotals)
        #expect(plain.transacciones.map(\.traspaso) == [false])
        #expect(!plain.transacciones[0].outsideTotals)
    }

    private func detalleBody(monto: String, subtotal: String, traspaso: Bool, ignorado: Bool = false) -> String {
        let row = #"{"id":"t-1","fecha":"2026-09-02T00:00:00.000Z","descripcion":"DEVOLUCION","origen":"Banco de Chile","monto":"\#(monto)","ignorado":\#(ignorado),"traspaso":\#(traspaso)}"#
        let group = #"{"categoriaId":"cat-1","nombre":"Restaurantes","icono":null,"subtotal":"\#(subtotal)","conteo":1,"transacciones":[\#(row)]}"#
        return #"{"periodo":"2026-09","fechaInicio":"2026-09-01","fechaFin":"2026-09-30","bucket":"Deseos","total":"\#(subtotal)","totalTransacciones":1,"totalCategorias":1,"porcentajeBp":null,"metaBp":3000,"fuenteIngreso":"detectado","grupos":[\#(group)]}"#
    }

    @Test func theTransferFlagOfABucketRowIsMapped() async throws {
        let marked = try await api(.json(detalleBody(monto: "300000", subtotal: "300000", traspaso: true)))
            .bucketDetalle(bucket: .deseos, periodo: sept)
        let plain = try await api(.json(detalleBody(monto: "300000", subtotal: "300000", traspaso: false)))
            .bucketDetalle(bucket: .deseos, periodo: sept)

        #expect(marked.grupos[0].transacciones.map(\.traspaso) == [true])
        #expect(marked.grupos[0].transacciones[0].outsideTotals)
        #expect(plain.grupos[0].transacciones.map(\.traspaso) == [false])
        // The ignored mark keeps working next to the new one.
        let ignored = try await api(.json(detalleBody(monto: "1", subtotal: "1", traspaso: false, ignorado: true)))
            .bucketDetalle(bucket: .deseos, periodo: sept)
        #expect(ignored.grupos[0].transacciones[0].ignorado)
        #expect(ignored.grupos[0].transacciones[0].outsideTotals)
    }

    // MARK: S4 refunds

    @Test func aRefundKeepsItsSignInTheRowAndInTheCategorySubtotal() async throws {
        let detalle = try await api(.json(detalleBody(monto: "-5000", subtotal: "-5000", traspaso: false)))
            .bucketDetalle(bucket: .deseos, periodo: sept)

        #expect(detalle.grupos[0].transacciones[0].monto == -5_000)
        #expect(detalle.grupos[0].subtotal == -5_000)
    }

    @Test func aSignedAmountIsNeverRoundedOrTruncated() async {
        await #expect(throws: DecodingError.self) {
            _ = try await api(.json(detalleBody(monto: "-5000.5", subtotal: "-5000", traspaso: false)))
                .bucketDetalle(bucket: .deseos, periodo: sept)
        }
        #expect((try? Money.pesos("-9007199254740993")) == -9_007_199_254_740_993)
        #expect((try? Money.pesos("-0")) == 0)
    }
}

private final class SeenTokens: @unchecked Sendable {
    private let lock = NSLock()
    private var _tokens: [String] = []
    func add(_ token: String) { lock.withLock { _tokens.append(token) } }
    var tokens: [String] { lock.withLock { _tokens } }
}
