import Foundation
import HTTPTypes
import Testing
@testable import Mirach

/// `GET /api/plan` through the real generated client and a fake transport.
struct PlanAPITests {
    private let serverURL = URL(string: "https://example.test")!

    private final class Expiry: @unchecked Sendable {
        private let lock = NSLock()
        private var _tokens: [String] = []
        func fire(_ token: String) { lock.withLock { _tokens.append(token) } }
        var tokens: [String] { lock.withLock { _tokens } }
    }

    private func makeAPI(_ transport: FakeTransport, expiry: Expiry = Expiry()) -> OpenAPIMirachAPI {
        OpenAPIMirachAPI(
            serverURL: serverURL, transport: transport,
            currentToken: { "tok-sent" }, onSessionExpired: { expiry.fire($0) }
        )
    }

    private func date(_ text: String) throws -> Date {
        try Date.ISO8601FormatStyle(includingFractionalSeconds: true).parse(text)
    }

    @Test func mapsTheFreePlanWithAnEndedTrial() async throws {
        let transport = FakeTransport.json(#"""
        {"plan":"gratis","origen":null,"venceEn":null,"renueva":false,"producto":null,"tienda":null,
         "prueba":{"venceEn":"2026-12-01T00:00:00.000Z","vigente":false,"avisoDiasRestantes":null},
         "fundador":{"cuposTotales":100,"cuposDisponibles":37}}
        """#)

        let plan = try await makeAPI(transport).plan()

        #expect(plan == PlanCuenta(
            esPlus: false, origen: nil, venceEn: nil, renueva: false, producto: nil, tienda: nil,
            prueba: .init(venceEn: try date("2026-12-01T00:00:00.000Z"), vigente: false, avisoDiasRestantes: nil),
            fundador: .init(cuposTotales: 100, cuposDisponibles: 37)
        ))
        #expect(transport.requests.first?.method == .get)
        #expect(transport.requests.first?.path == "/api/plan")
    }

    @Test func mapsASubscriptionThatRenews() async throws {
        let transport = FakeTransport.json(#"""
        {"plan":"plus","origen":"suscripcion","venceEn":"2027-01-15T10:30:00.000Z","renueva":true,
         "producto":"plus_anual","tienda":"app_store","prueba":null,"fundador":null}
        """#)

        let plan = try await makeAPI(transport).plan()

        #expect(plan == PlanCuenta(
            esPlus: true, origen: .suscripcion, venceEn: try date("2027-01-15T10:30:00.000Z"), renueva: true,
            producto: "plus_anual", tienda: .appStore, prueba: nil, fundador: nil
        ))
    }

    @Test func mapsTheTrialWithItsNotice() async throws {
        let transport = FakeTransport.json(#"""
        {"plan":"plus","origen":"prueba","venceEn":"2026-12-01T00:00:00.000Z","renueva":false,
         "producto":null,"tienda":null,
         "prueba":{"venceEn":"2026-12-01T00:00:00.000Z","vigente":true,"avisoDiasRestantes":3},"fundador":null}
        """#)

        let plan = try await makeAPI(transport).plan()

        #expect(plan.origen == .prueba)
        #expect(plan.prueba == .init(venceEn: try date("2026-12-01T00:00:00.000Z"), vigente: true, avisoDiasRestantes: 3))
    }

    @Test func mapsEveryOriginAndStore() async throws {
        let origenes: [(String, PlanCuenta.Origen)] = [
            ("suscripcion", .suscripcion), ("prueba", .prueba), ("tester_vitalicio", .testerVitalicio),
            ("fundador", .fundador), ("lanzamiento", .lanzamiento),
        ]
        for (wire, origen) in origenes {
            let transport = FakeTransport.json(
                #"{"plan":"plus","origen":"\#(wire)","venceEn":null,"renueva":false,"producto":null,"tienda":"play_store","prueba":null,"fundador":null}"#
            )

            let plan = try await makeAPI(transport).plan()

            #expect(plan.origen == origen)
            #expect(plan.tienda == .playStore)
            #expect(plan.esPlus)
        }
    }

    @Test func mapsTheBanksOfTheFreePlan() async throws {
        let transport = FakeTransport.json(#"""
        {"plan":"gratis","origen":null,"venceEn":null,"renueva":false,"producto":null,"tienda":null,
         "prueba":null,"fundador":null,"bancos":{"maximo":2,"usados":["Banco de Chile","BancoEstado"]}}
        """#)

        let plan = try await makeAPI(transport).plan()

        #expect(plan.bancos == .init(maximo: 2, usados: ["Banco de Chile", "BancoEstado"]))
        #expect(!plan.esPlus)
        #expect(plan.fundador == nil)
    }

    @Test func mapsNoBanksWithPlusAndWhenTheFieldIsAbsent() async throws {
        let withNull = FakeTransport.json(
            #"{"plan":"plus","origen":"suscripcion","venceEn":null,"renueva":true,"producto":"plus_anual","tienda":"app_store","prueba":null,"fundador":null,"bancos":null}"#
        )
        let absent = FakeTransport.json(
            #"{"plan":"plus","origen":"suscripcion","venceEn":null,"renueva":true,"producto":"plus_anual","tienda":"app_store","prueba":null,"fundador":null}"#
        )

        let first = try await makeAPI(withNull).plan()
        let second = try await makeAPI(absent).plan()

        #expect(first.bancos == nil)
        #expect(second.bancos == nil)
        #expect(first == second)
        #expect(first.producto == "plus_anual")
    }

    @Test func treatsA401AsAnExpiredSessionAndNotifiesOnce() async {
        let expiry = Expiry()
        let transport = FakeTransport.json(#"{"message":"x","code":"SESION_INVALIDA"}"#, status: .unauthorized)

        await #expect(throws: APIError.sessionExpired) { _ = try await makeAPI(transport, expiry: expiry).plan() }
        #expect(expiry.tokens == ["tok-sent"])
    }

    @Test func treatsOtherAnswersAsServerFailures() async {
        let transport = FakeTransport.json("{}", status: .serviceUnavailable)

        await #expect(throws: APIError.badStatus(503)) { _ = try await makeAPI(transport).plan() }
    }
}
