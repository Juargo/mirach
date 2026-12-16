import Foundation
import OpenAPIRuntime

/// Product events (ADR-011 §2): one path for every event, the batch always holds one.
extension OpenAPIMirachAPI {
    func enviarEvento(_ evento: EventoProducto, ocurridoEn: Date) async throws {
        let sentToken = currentToken()
        // A name outside the contract's closed list is not sent: it would only be a 400.
        guard let item = Self.wire(evento, ocurridoEn: ocurridoEn) else { return }
        do {
            let body = Operations.post_sol_api_sol_eventos.Input.Body.jsonPayload(
                eventos: [item]
            )
            switch try await client.post_sol_api_sol_eventos(body: .json(body)) {
            case .noContent:
                return
            case .badRequest:
                // The app only sends fixed, valid events: a 400 is a bug, not a user error.
                throw APIError.badStatus(400)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    private static func wire(_ evento: EventoProducto, ocurridoEn: Date) -> Components.Schemas.EventoApp? {
        switch evento {
        case .respuestaTeSirvio(let respuesta):
            let wire: Components.Schemas.EventoRespuestaTeSirvio.propiedadesPayload.respuestaPayload =
                switch respuesta {
                case .si: .si
                case .no: .no
                }
            return .respuesta_te_sirvio(.init(
                nombre: .respuesta_te_sirvio, ocurridoEn: ocurridoEn, propiedades: .init(respuesta: wire)
            ))
        case .resumenVisto(let conDatos):
            return .resumen_visto(.init(
                nombre: .resumen_visto, ocurridoEn: ocurridoEn, propiedades: .init(conDatos: conDatos)
            ))
        case .onboardingPaso(let step):
            let wire: Components.Schemas.EventoOnboardingPaso.propiedadesPayload.pasoPayload =
                switch step {
                case .ingreso: .ingreso
                case .perfil: .perfil
                case .cartola: .cartola
                }
            return .onboarding_paso(.init(
                nombre: .onboarding_paso, ocurridoEn: ocurridoEn, propiedades: .init(paso: wire)
            ))
        case .guiaBancoAbierta(let banco, let origen):
            typealias Props = Components.Schemas.EventoGuiaBancoAbierta.propiedadesPayload
            guard let bancoWire = Props.bancoPayload(rawValue: banco),
                  let origenWire = Props.origenPayload(rawValue: origen.rawValue) else { return nil }
            return .guia_banco_abierta(.init(
                nombre: .guia_banco_abierta, ocurridoEn: ocurridoEn,
                propiedades: .init(banco: bancoWire, origen: origenWire)
            ))
        }
    }
}
