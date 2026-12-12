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

    func presupuestoActual() async throws -> PresupuestoActual {
        try Self.actual(from: try await presupuesto())
    }

    private static func actual(from response: Components.Schemas.PerfilPresupuestoResponse) throws -> PresupuestoActual {
        PresupuestoActual(
            perfil: map(response.perfil),
            metas: MetasPresupuesto(
                necesidades: response.metas.Necesidades, deseos: response.metas.Deseos, ahorro: response.metas.Ahorro
            ),
            diaCorte: response.diaCorte,
            ingresoDeclarado: try response.ingresoDeclarado.map(Money.pesos)
        )
    }

    func guardarIngresoDeclarado(_ ingreso: Int, sobre actual: PresupuestoActual) async throws -> PresupuestoActual {
        // Money goes as a decimal string; `diaCorte` is left out so it stays.
        try await guardarCampo(sobre: actual, ingresoDeclarado: String(ingreso), diaCorte: nil)
    }

    func guardarDiaCorte(_ dia: Int, sobre actual: PresupuestoActual) async throws -> PresupuestoActual {
        // `ingresoDeclarado` is left out so it stays.
        try await guardarCampo(sobre: actual, ingresoDeclarado: nil, diaCorte: dia)
    }

    /// The contract requires `perfil` (and `metas` for `personalizado`), so the saved ones go along.
    private func guardarCampo(
        sobre actual: PresupuestoActual, ingresoDeclarado: String?, diaCorte: Int?
    ) async throws -> PresupuestoActual {
        let request: Components.Schemas.PerfilPresupuestoUpdateRequest
        switch actual.perfil {
        case .predefinido(let perfil):
            request = .init(value1: .init(
                diaCorte: diaCorte, ingresoDeclarado: ingresoDeclarado, perfil: Self.payload(perfil)
            ))
        case .personalizado:
            request = .init(value2: .init(
                diaCorte: diaCorte, ingresoDeclarado: ingresoDeclarado,
                metas: .init(Ahorro: actual.metas.ahorro, Deseos: actual.metas.deseos, Necesidades: actual.metas.necesidades),
                perfil: .personalizado
            ))
        }
        return try Self.actual(from: try await enviar(request))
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
        Self.map(try await enviar(.init(value1: predefinido)).perfil)
    }

    private func enviar(
        _ body: Components.Schemas.PerfilPresupuestoUpdateRequest
    ) async throws -> Components.Schemas.PerfilPresupuestoResponse {
        let sentToken = currentToken()
        do {
            switch try await client.put_sol_api_sol_perfil_sol_presupuesto(.init(body: .json(body))) {
            case .ok(let ok):
                return try ok.body.json
            case .badRequest:
                // The app only sends ids, days and amounts it built itself: a bug, not a user error.
                throw APIError.badStatus(400)
            case .forbidden(let forbidden):
                // Only a custom profile needs Plus. The app picks predefined ones, and resends a
                // saved custom one only with the income or the day; the screen offers the plans
                // if a 403 ever comes.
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
