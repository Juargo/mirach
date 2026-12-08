import Foundation
import OpenAPIRuntime

extension OpenAPIMirachAPI {
    func perfilPresupuesto() async throws -> PerfilPresupuesto {
        Self.map(try await presupuesto().perfil)
    }

    func ingresoDeclarado() async throws -> Int? {
        try await presupuesto().ingresoDeclarado.map(Money.pesos)
    }

    func guardarPerfilPresupuesto(_ perfil: PerfilPredefinido) async throws -> PerfilPresupuesto {
        // Only `perfil` goes: `diaCorte` and `ingresoDeclarado` stay as the server has them.
        try await guardar(.init(perfil: Self.payload(perfil)))
    }

    func guardarPerfilPresupuesto(
        _ perfil: PerfilPredefinido, ingresoDeclarado: Int
    ) async throws -> PerfilPresupuesto {
        // Money goes as a decimal string, like it comes; `diaCorte` stays as the server has it.
        try await guardar(.init(ingresoDeclarado: String(ingresoDeclarado), perfil: Self.payload(perfil)))
    }

    private func presupuesto() async throws -> Components.Schemas.PerfilPresupuestoResponse {
        let sentToken = currentToken()
        do {
            switch try await client.get_sol_api_sol_perfil_sol_presupuesto(.init()) {
            case .ok(let ok):
                return try ok.body.json
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    private func guardar(
        _ predefinido: Components.Schemas.PerfilPresupuestoPredefinido
    ) async throws -> PerfilPresupuesto {
        let sentToken = currentToken()
        let body = Components.Schemas.PerfilPresupuestoUpdateRequest(value1: predefinido)
        do {
            switch try await client.put_sol_api_sol_perfil_sol_presupuesto(.init(body: .json(body))) {
            case .ok(let ok):
                return Self.map(try ok.body.json.perfil)
            case .badRequest:
                // The app only sends ids and amounts it built itself: a bug, not a user error.
                throw APIError.badStatus(400)
            case .forbidden(let forbidden):
                // Only a custom profile needs Plus and the app sends predefined ones, but the
                // contract declares it: the screen offers the plans if it ever comes.
                throw APIError.plusRequired(message: try forbidden.body.json.message)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    private static func map(_ perfil: Components.Schemas.PerfilPresupuestoResponse.perfilPayload) -> PerfilPresupuesto {
        switch perfil {
        case ._50_30_20: .predefinido(.p50_30_20)
        case ._65_20_15: .predefinido(.p65_20_15)
        case ._80_10_10: .predefinido(.p80_10_10)
        case ._90_5_5: .predefinido(.p90_5_5)
        case .personalizado: .personalizado
        }
    }

    private static func payload(
        _ perfil: PerfilPredefinido
    ) -> Components.Schemas.PerfilPresupuestoPredefinido.perfilPayload {
        switch perfil {
        case .p50_30_20: ._50_30_20
        case .p65_20_15: ._65_20_15
        case .p80_10_10: ._80_10_10
        case .p90_5_5: ._90_5_5
        }
    }
}
