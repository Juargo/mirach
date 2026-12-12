import Foundation
import HTTPTypes
import Testing
@testable import Mirach

/// Screens 48 and 51: the whole budget read and the `PUT /api/perfil/presupuesto` that changes one
/// field next to the saved profile, through the real generated client and a fake transport.
struct AjustePresupuestoAPITests {
    private let serverURL = URL(string: "https://example.test")!

    private func makeAPI(_ transport: FakeTransport) -> OpenAPIMirachAPI {
        OpenAPIMirachAPI(
            serverURL: serverURL, transport: transport,
            currentToken: { "tok" }, onSessionExpired: { _ in }
        )
    }

    private func body(perfil: String, dia: Int = 1, ingreso: String = "null") -> String {
        #"{"perfil":"\#(perfil)","metas":{"Necesidades":5000,"Deseos":3000,"Ahorro":2000},"diaCorte":\#(dia),"ingresoDeclarado":\#(ingreso)}"#
    }

    private func sent(_ transport: FakeTransport) throws -> [String: Any] {
        let text = try #require(transport.bodies.first)
        return try #require(try JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any])
    }

    private func predefinido(_ perfil: PerfilPredefinido, dia: Int = 1, ingreso: Int? = nil) -> PresupuestoActual {
        PresupuestoActual(
            perfil: .predefinido(perfil), metas: .init(necesidades: 5000, deseos: 3000, ahorro: 2000),
            diaCorte: dia, ingresoDeclarado: ingreso
        )
    }

    @Test func readsTheWholeBudget() async throws {
        let transport = FakeTransport.json(body(perfil: "65_20_15", dia: 25, ingreso: #""1200000""#))

        let actual = try await makeAPI(transport).presupuestoActual()

        #expect(actual.perfil == .predefinido(.p65_20_15))
        #expect(actual.diaCorte == 25)
        #expect(actual.ingresoDeclarado == 1_200_000)
        #expect(actual.metas == .init(necesidades: 5000, deseos: 3000, ahorro: 2000))
        #expect(transport.requests.first?.method == .get)
        #expect(transport.requests.first?.path == "/api/perfil/presupuesto")
    }

    @Test func savingTheIncomeKeepsThePerfilAndOmitsDiaCorte() async throws {
        let transport = FakeTransport.json(body(perfil: "80_10_10", dia: 5, ingreso: #""900000""#))

        let result = try await makeAPI(transport).guardarIngresoDeclarado(900_000, sobre: predefinido(.p80_10_10, dia: 5))

        #expect(result.ingresoDeclarado == 900_000)
        #expect(transport.requests.first?.method == .put)
        #expect(transport.requests.first?.path == "/api/perfil/presupuesto")
        let json = try sent(transport)
        #expect(json.keys.sorted() == ["ingresoDeclarado", "perfil"], "diaCorte is left out so it stays")
        #expect(json["perfil"] as? String == "80_10_10")
        #expect(json["ingresoDeclarado"] as? String == "900000", "money goes as a decimal string")
    }

    @Test func savingTheDayKeepsThePerfilAndOmitsIngresoDeclarado() async throws {
        let transport = FakeTransport.json(body(perfil: "90_5_5", dia: 25, ingreso: #""500000""#))

        let result = try await makeAPI(transport).guardarDiaCorte(25, sobre: predefinido(.p90_5_5, ingreso: 500_000))

        #expect(result.diaCorte == 25)
        #expect(transport.requests.first?.method == .put)
        let json = try sent(transport)
        #expect(json.keys.sorted() == ["diaCorte", "perfil"], "ingresoDeclarado is left out so it stays")
        #expect(json["perfil"] as? String == "90_5_5")
        #expect(json["diaCorte"] as? Int == 25)
    }

    @Test func aPersonalizadoProfileTravelsWithItsMetas() async throws {
        let personalizado = PresupuestoActual(
            perfil: .personalizado, metas: .init(necesidades: 4000, deseos: 3500, ahorro: 2500),
            diaCorte: 1, ingresoDeclarado: nil
        )
        for call in 0..<2 {
            let transport = FakeTransport.json(body(perfil: "personalizado"))
            let api = makeAPI(transport)
            if call == 0 {
                _ = try await api.guardarIngresoDeclarado(700_000, sobre: personalizado)
            } else {
                _ = try await api.guardarDiaCorte(10, sobre: personalizado)
            }

            let json = try sent(transport)
            #expect(json["perfil"] as? String == "personalizado")
            let metas = try #require(json["metas"] as? [String: Int])
            #expect(metas == ["Necesidades": 4000, "Deseos": 3500, "Ahorro": 2500])
            #expect(json.keys.contains(call == 0 ? "diaCorte" : "ingresoDeclarado") == false)
        }
    }

    @Test func aRejectedSaveIsAGenericFailureAndA403IsPlus() async {
        let rejected = FakeTransport.json(#"{"message":"x","code":"DIA_CORTE_INVALIDO"}"#, status: .badRequest)
        await #expect(throws: APIError.badStatus(400)) {
            _ = try await makeAPI(rejected).guardarDiaCorte(10, sobre: predefinido(.p50_30_20))
        }

        let plus = FakeTransport.json(
            #"{"message":"Necesitas Plus.","code":"PLAN_PLUS_REQUERIDO"}"#, status: .forbidden
        )
        await #expect(throws: APIError.plusRequired(message: "Necesitas Plus.")) {
            _ = try await makeAPI(plus).guardarIngresoDeclarado(1, sobre: predefinido(.p50_30_20))
        }
    }

    @Test func aReadMapsA401AndOtherStatuses() async {
        let unauthorized = FakeTransport.json(#"{"message":"x","code":"SESION_INVALIDA"}"#, status: .unauthorized)
        await #expect(throws: APIError.sessionExpired) { _ = try await makeAPI(unauthorized).presupuestoActual() }

        let down = FakeTransport.json("{}", status: .serviceUnavailable)
        await #expect(throws: APIError.badStatus(503)) { _ = try await makeAPI(down).presupuestoActual() }
    }
}
