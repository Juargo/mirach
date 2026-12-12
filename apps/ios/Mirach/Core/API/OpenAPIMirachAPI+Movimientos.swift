import Foundation
import OpenAPIRuntime

/// Movements typed by hand (MOV-02) and their removal (MOV-09).
extension OpenAPIMirachAPI {
    func registrarMovimiento(_ nuevo: MovimientoManualNuevo) async throws -> String {
        let sentToken = currentToken()
        do {
            let input = Operations.post_sol_api_sol_movimientos.Input(body: .json(Self.body(of: nuevo)))
            switch try await client.post_sol_api_sol_movimientos(input) {
            case .created(let created):
                return try created.body.json.id
            case .badRequest(let rejected):
                // A body the app cannot read is still a rejection: it keeps the generic message.
                guard let payload = try? rejected.body.json else { throw APIError.badStatus(400) }
                throw MovimientoManualError.rejected(code: payload.code, message: payload.message)
            case .forbidden(let forbidden):
                if let body = try? forbidden.body.json, body.code == .PLAN_PLUS_REQUERIDO {
                    throw APIError.plusRequired(message: body.message)
                }
                throw APIError.badStatus(403)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .internalServerError:
                throw APIError.badStatus(500)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func eliminarMovimiento(id: String) async throws {
        let sentToken = currentToken()
        do {
            switch try await client.delete_sol_api_sol_movimientos_sol__lcub_id_rcub_(.init(path: .init(id: id))) {
            case .noContent:
                return
            case .notFound:
                throw ReclasificarError.movementNotFound
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    private static func body(of nuevo: MovimientoManualNuevo) -> Operations.post_sol_api_sol_movimientos.Input.Body.jsonPayload {
        let monto = String(nuevo.monto)
        switch nuevo.clase {
        case .ingreso:
            return .init(value1: .init(descripcion: nuevo.descripcion, fecha: nuevo.fecha, monto: monto, tipo: .Ingreso))
        case .gasto(let bucket, let categoriaId):
            let wire: Operations.post_sol_api_sol_movimientos.Input.Body.jsonPayload.Value2Payload.bucketPayload
            switch bucket {
            case .necesidades: wire = .Necesidades
            case .deseos: wire = .Deseos
            case .ahorro: wire = .Ahorro
            }
            return .init(value2: .init(
                bucket: wire, categoriaId: categoriaId, descripcion: nuevo.descripcion,
                fecha: nuevo.fecha, monto: monto, tipo: .Gasto
            ))
        }
    }
}
