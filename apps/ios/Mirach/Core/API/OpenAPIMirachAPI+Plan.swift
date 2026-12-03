import Foundation
import OpenAPIRuntime

extension OpenAPIMirachAPI {
    func plan() async throws -> PlanCuenta {
        let sentToken = currentToken()
        do {
            switch try await client.get_sol_api_sol_plan(.init()) {
            case .ok(let ok):
                return try Self.map(try ok.body.json)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    private static func map(_ wire: Components.Schemas.PlanResponse) throws -> PlanCuenta {
        PlanCuenta(
            esPlus: wire.plan == .plus,
            origen: wire.origen.flatMap(origen),
            venceEn: try wire.venceEn.map(parseExpiry),
            renueva: wire.renueva,
            producto: wire.producto,
            tienda: wire.tienda.flatMap(tienda),
            prueba: try wire.prueba.map {
                .init(
                    venceEn: try parseExpiry($0.venceEn), vigente: $0.vigente,
                    avisoDiasRestantes: $0.avisoDiasRestantes
                )
            },
            fundador: wire.fundador.map {
                .init(cuposTotales: $0.cuposTotales, cuposDisponibles: $0.cuposDisponibles)
            },
            bancos: wire.bancos.map { .init(maximo: $0.maximo, usados: $0.usados) }
        )
    }

    private static func origen(_ wire: Components.Schemas.PlanResponse.origenPayload) -> PlanCuenta.Origen? {
        switch wire {
        case .suscripcion: .suscripcion
        case .prueba: .prueba
        case .tester_vitalicio: .testerVitalicio
        case .fundador: .fundador
        case .lanzamiento: .lanzamiento
        // The generator turns the `null` the spec lists among the values into this case.
        case ._empty: nil
        }
    }

    private static func tienda(_ wire: Components.Schemas.PlanResponse.tiendaPayload) -> PlanCuenta.Tienda? {
        switch wire {
        case .app_store: .appStore
        case .play_store: .playStore
        case ._empty: nil
        }
    }
}
