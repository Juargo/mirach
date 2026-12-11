import Foundation
import OpenAPIRuntime

/// PRI-04: the movement export.
extension OpenAPIMirachAPI {
    /// The largest export the app accepts (50 MiB); a bigger body fails instead of filling memory.
    static let exportSizeLimit = 50 * 1024 * 1024

    func exportarMovimientos() async throws -> Data {
        let sentToken = currentToken()
        do {
            switch try await client.get_sol_api_sol_movimientos_sol_exportar() {
            case .ok(let ok):
                // The body is kept as received: the BOM and the accents are not touched.
                return try await Data(collecting: try ok.body.csv, upTo: Self.exportSizeLimit)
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
