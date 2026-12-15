import Foundation
import OpenAPIRuntime

/// Product events (ADR-011): only «respuesta_te_sirvio» exists for now.
extension OpenAPIMirachAPI {
    func enviarRespuestaTeSirvio(_ respuesta: RespuestaTeSirvio, ocurridoEn: Date) async throws {
        let sentToken = currentToken()
        do {
            typealias Evento = Operations.post_sol_api_sol_eventos.Input.Body.jsonPayload.eventosPayloadPayload
            let wire: Evento.propiedadesPayload.respuestaPayload = switch respuesta {
            case .si: .si
            case .no: .no
            }
            let evento = Evento(
                nombre: .respuesta_te_sirvio, ocurridoEn: ocurridoEn, propiedades: .init(respuesta: wire)
            )
            let body = Operations.post_sol_api_sol_eventos.Input.Body.jsonPayload(eventos: [evento])
            switch try await client.post_sol_api_sol_eventos(body: .json(body)) {
            case .noContent:
                return
            case .badRequest:
                // The app only sends a fixed, valid event: a 400 is a bug, not a user error.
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
}
