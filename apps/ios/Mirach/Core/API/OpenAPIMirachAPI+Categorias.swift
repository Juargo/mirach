import Foundation
import HTTPTypes
import OpenAPIRuntime

extension OpenAPIMirachAPI {
    private typealias Body = Operations.post_sol_api_sol_categorias.Input.Body.jsonPayload

    func crearCategoria(_ new: NuevaCategoria) async throws -> CategoriaCatalogo {
        let sentToken = currentToken()
        // The simplest match type; the screen never sends a priority.
        let pattern = new.patron?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let body = Body(
            bucket: new.bucket.apiName,
            icono: new.icono,
            nombre: new.nombre,
            patrones: pattern.isEmpty ? nil : [.init(matchType: "CONTAINS", patron: pattern)]
        )
        do {
            switch try await client.post_sol_api_sol_categorias(body: .json(body)) {
            case .created(let created):
                return try Self.mapped(try created.body.json)
            case .badRequest(let bad):
                throw Self.categoriaError(from: try bad.body.json)
            case .conflict(let conflict):
                throw Self.categoriaError(from: try conflict.body.json)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .forbidden(let forbidden):
                // Creating categories is Plus (CLA-09): the screens offer the plans.
                throw APIError.plusRequired(message: try forbidden.body.json.message)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    /// `PATCH /api/categorias/{id}` with only the fields that changed.
    func actualizarCategoria(id: String, cambios: CategoriaCambios) async throws -> CategoriaCatalogo {
        if cambios.quitarIcono { return try await actualizarCategoriaQuitandoIcono(id: id, cambios: cambios) }
        let sentToken = currentToken()
        let body = Operations.patch_sol_api_sol_categorias_sol__lcub_id_rcub_.Input.Body.jsonPayload(
            bucket: cambios.bucket?.apiName, icono: cambios.icono, nombre: cambios.nombre
        )
        do {
            switch try await client.patch_sol_api_sol_categorias_sol__lcub_id_rcub_(path: .init(id: id), body: .json(body)) {
            case .ok(let ok):
                return try Self.mapped(try ok.body.json)
            case .badRequest(let bad):
                throw Self.categoriaError(from: try bad.body.json)
            case .conflict(let conflict):
                throw Self.categoriaError(from: try conflict.body.json)
            case .notFound:
                // Like the deletion: whatever its code, the category is not there.
                throw CategoriaError.notFound
            case .forbidden(let forbidden):
                throw Self.categoriaForbidden(try? forbidden.body.json)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    /// The same `PATCH` with `"icono": null` (CATICO-03). The generated client drops a nil optional
    /// when it encodes, so this one request is built by hand and sent through the same middlewares
    /// (credentials, app headers) and transport. Its answers map like any other update.
    private func actualizarCategoriaQuitandoIcono(id: String, cambios: CategoriaCambios) async throws -> CategoriaCatalogo {
        let sentToken = currentToken()
        var fields: [String: Any] = ["icono": NSNull()]
        if let nombre = cambios.nombre { fields["nombre"] = nombre }
        if let bucket = cambios.bucket { fields["bucket"] = bucket.apiName }
        if let icono = cambios.icono { fields["icono"] = icono }
        let body = try JSONSerialization.data(withJSONObject: fields)

        var segment = CharacterSet.urlPathAllowed
        segment.remove("/")
        let escapedId = id.addingPercentEncoding(withAllowedCharacters: segment) ?? id
        var request = HTTPRequest(method: .patch, scheme: nil, authority: nil, path: "/api/categorias/\(escapedId)")
        request.headerFields[.contentType] = "application/json; charset=utf-8"
        request.headerFields[.accept] = "application/json"

        let (response, responseBody) = try await sendThroughMiddlewares(
            request, body: HTTPBody(body), operationID: Operations.patch_sol_api_sol_categorias_sol__lcub_id_rcub_.id
        )
        var data = Data()
        if let responseBody { data = try await Data(collecting: responseBody, upTo: 2 * 1024 * 1024) }
        let decoder = JSONDecoder()
        switch response.status.code {
        case 200:
            return try Self.mapped(decoder.decode(Components.Schemas.CategoriaResponse.self, from: data))
        case 400, 409:
            throw Self.categoriaError(from: try decoder.decode(Components.Schemas.CatalogoErrorResponse.self, from: data))
        case 404:
            throw CategoriaError.notFound
        case 403:
            throw Self.categoriaForbidden(try? decoder.decode(Components.Schemas.CatalogoProhibidoErrorResponse.self, from: data))
        case 401:
            let wire = try decoder.decode(Components.Schemas.UnauthorizedResponse.self, from: data)
            throw rejection(code: wire.code, sentToken: sentToken)
        default:
            throw APIError.badStatus(response.status.code)
        }
    }

    /// Runs a hand-built request through the middlewares, outermost first, like the generated client.
    private func sendThroughMiddlewares(
        _ request: HTTPRequest, body: HTTPBody?, operationID: String
    ) async throws -> (HTTPResponse, HTTPBody?) {
        let transport = transport
        var next: @Sendable (HTTPRequest, HTTPBody?, URL) async throws -> (HTTPResponse, HTTPBody?) = {
            try await transport.send($0, body: $1, baseURL: $2, operationID: operationID)
        }
        for middleware in middlewares.reversed() {
            let inner = next
            next = { try await middleware.intercept($0, body: $1, baseURL: $2, operationID: operationID, next: inner) }
        }
        return try await next(request, body, serverURL)
    }

    func eliminarCategoria(id: String) async throws {
        let sentToken = currentToken()
        do {
            switch try await client.delete_sol_api_sol_categorias_sol__lcub_id_rcub_(path: .init(id: id)) {
            case .noContent:
                return
            case .notFound:
                throw CategoriaError.notFound
            case .forbidden(let forbidden):
                throw Self.categoriaForbidden(try? forbidden.body.json)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func crearPatron(categoriaId: String, patron: String, moverDelPeriodo: Periodo?) async throws -> PatronCreado {
        let sentToken = currentToken()
        // CLA-14: a new pattern is always «contains».
        let body = Operations.post_sol_api_sol_patrones.Input.Body.jsonPayload(
            categoriaId: categoriaId, matchType: MatchType.contains.apiName,
            moverDelPeriodo: moverDelPeriodo?.apiValue, patron: patron
        )
        do {
            switch try await client.post_sol_api_sol_patrones(body: .json(body)) {
            case .created(let created):
                let wire = try created.body.json
                return PatronCreado(patron: Self.mapped(wire), movidos: wire.movidos)
            case .badRequest(let bad):
                throw Self.patronError(from: try bad.body.json)
            case .notFound(let missing):
                throw Self.patronError(from: try missing.body.json)
            case .conflict(let conflict):
                throw Self.patronError(from: try conflict.body.json)
            case .forbidden(let forbidden):
                throw try Self.patronForbidden(forbidden.body.json)
            case .serviceUnavailable(let unavailable):
                throw PatronError.rejected(message: try unavailable.body.json.message)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func vistaPreviaPatron(categoriaId: String, patron: String) async throws -> VistaPreviaPatron {
        let sentToken = currentToken()
        let body = Operations.post_sol_api_sol_patrones_sol_vista_hyphen_previa.Input.Body.jsonPayload(
            categoriaId: categoriaId, patron: patron
        )
        do {
            switch try await client.post_sol_api_sol_patrones_sol_vista_hyphen_previa(body: .json(body)) {
            case .ok(let ok):
                return try Self.mapped(try ok.body.json)
            case .badRequest(let bad):
                throw Self.patronError(from: try bad.body.json)
            case .notFound(let missing):
                throw Self.patronError(from: try missing.body.json)
            case .forbidden(let forbidden):
                throw try Self.patronForbidden(forbidden.body.json)
            case .serviceUnavailable:
                throw APIError.badStatus(503)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func crearPatron(categoriaId: String, patron: String, matchType: MatchType) async throws -> PatronCategoria {
        let sentToken = currentToken()
        let body = Operations.post_sol_api_sol_patrones.Input.Body.jsonPayload(
            categoriaId: categoriaId, matchType: matchType.apiName, patron: patron
        )
        do {
            switch try await client.post_sol_api_sol_patrones(body: .json(body)) {
            case .created(let created):
                return Self.mapped(try created.body.json)
            case .badRequest(let bad):
                throw Self.patronError(from: try bad.body.json)
            case .notFound(let missing):
                throw Self.patronError(from: try missing.body.json)
            case .conflict(let conflict):
                throw Self.patronError(from: try conflict.body.json)
            case .forbidden(let forbidden):
                // CLA-18: "Desconocido" accepts no patterns; the server explains why.
                throw try Self.patronForbidden(forbidden.body.json)
            case .serviceUnavailable(let unavailable):
                // Only with `moverDelPeriodo`, which this call never sends.
                throw PatronError.rejected(message: try unavailable.body.json.message)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    /// `PATCH /api/patrones/{id}` with only the fields that changed.
    func actualizarPatron(id: String, cambios: PatronCambios) async throws -> PatronCategoria {
        let sentToken = currentToken()
        let body = Operations.patch_sol_api_sol_patrones_sol__lcub_id_rcub_.Input.Body.jsonPayload(
            categoriaId: cambios.categoriaId, matchType: cambios.matchType?.apiName, patron: cambios.patron
        )
        do {
            switch try await client.patch_sol_api_sol_patrones_sol__lcub_id_rcub_(path: .init(id: id), body: .json(body)) {
            case .ok(let ok):
                return Self.mapped(try ok.body.json)
            case .badRequest(let bad):
                throw Self.patronError(from: try bad.body.json)
            case .notFound(let missing):
                throw Self.patronError(from: try missing.body.json)
            case .conflict(let conflict):
                throw Self.patronError(from: try conflict.body.json)
            case .forbidden(let forbidden):
                // CLA-18: moving it into «Desconocido»; the server explains why.
                throw try Self.patronForbidden(forbidden.body.json)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func eliminarPatron(id: String) async throws {
        let sentToken = currentToken()
        do {
            switch try await client.delete_sol_api_sol_patrones_sol__lcub_id_rcub_(path: .init(id: id)) {
            case .noContent:
                return
            case .notFound:
                throw PatronError.patternNotFound
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .forbidden(let forbidden):
                // Deleting patterns is Plus (CLA-09): the screens offer the plans.
                throw APIError.plusRequired(message: try forbidden.body.json.message)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    // MARK: mapping

    /// The 403 of the catalog routes is either the free plan (PLA-01) or a protected category.
    /// A body the app cannot read keeps the meaning this answer always had: a protected category.
    private static func categoriaForbidden(_ wire: Components.Schemas.CatalogoProhibidoErrorResponse?) -> any Error {
        guard let wire, wire.code == .PLAN_PLUS_REQUERIDO else { return CategoriaError.isInternal }
        return APIError.plusRequired(message: wire.message)
    }

    private static func patronForbidden(_ wire: Components.Schemas.CatalogoProhibidoErrorResponse) -> any Error {
        wire.code == .PLAN_PLUS_REQUERIDO
            ? APIError.plusRequired(message: wire.message) : PatronError.rejected(message: wire.message)
    }

    private static func mapped(_ wire: Components.Schemas.CategoriaResponse) throws -> CategoriaCatalogo {
        guard let category = IngestaMapper.category(wire) else {
            throw IngestaMapper.malformed("bucket \(wire.bucket)")
        }
        return category
    }

    private static func mapped(_ wire: Components.Schemas.PatronResponse) -> PatronCategoria {
        PatronCategoria(id: wire.id, patron: wire.patron, matchType: MatchType(apiName: wire.matchType))
    }

    /// `POST /api/patrones` 201 also carries `movidos` (CLA-15); nothing moves without `moverDelPeriodo`.
    private static func mapped(_ wire: Components.Schemas.PatronCreateResponse) -> PatronCategoria {
        PatronCategoria(id: wire.id, patron: wire.patron, matchType: MatchType(apiName: wire.matchType))
    }

    private static func mapped(_ wire: Components.Schemas.PatronVistaPreviaResponse) throws -> VistaPreviaPatron {
        guard let periodo = Periodo(wire.periodo) else { throw IngestaMapper.malformed("periodo \(wire.periodo)") }
        return VistaPreviaPatron(
            periodo: periodo,
            patron: wire.patron,
            total: wire.total,
            coincidencias: try wire.coincidencias.map { item in
                let monto: Int
                do { monto = try Money.pesos(item.monto) } catch { throw IngestaMapper.malformed("amount \(item.monto)") }
                return CoincidenciaPatron(
                    id: item.id, descripcion: item.descripcion, fecha: try IngestaMapper.date(item.fecha), monto: monto
                )
            },
            existente: try wire.existente.map { try existente($0.value1) }
        )
    }

    static func existente(_ wire: Components.Schemas.PatronExistente) throws -> PatronExistente {
        guard let bucket = Bucket(apiName: wire.bucket) else { throw IngestaMapper.malformed("bucket \(wire.bucket)") }
        return PatronExistente(patronId: wire.patronId, categoriaId: wire.categoriaId, categoria: wire.categoria, bucket: bucket)
    }

    private static func categoriaError(from wire: Components.Schemas.CatalogoErrorResponse) -> CategoriaError {
        categoriaError(code: wire.code, index: wire.indice.map(Int.init), message: wire.message)
    }

    /// One case per `code` the catalog names; anything else keeps the server's message.
    static func categoriaError(code: String, index: Int?, message: String) -> CategoriaError {
        switch code {
        case "NOMBRE_INVALIDO": .invalidName
        case "BUCKET_NO_ASIGNABLE": .bucketNotAssignable
        case "ICONO_INVALIDO": .invalidIcon
        case "PATRON_INVALIDO": .invalidPattern(index: index)
        case "MATCH_TYPE_INVALIDO": .invalidMatchType(index: index)
        case "REGEX_INVALIDA": .invalidRegex(index: index)
        case "NOMBRE_DUPLICADO": .duplicateName
        case "PATRON_DUPLICADO": .duplicatePattern(index: index)
        case "CATEGORIA_NO_ENCONTRADA": .notFound
        default: .rejected(message: message)
        }
    }

    private static func patronError(from wire: Components.Schemas.CatalogoErrorResponse) -> PatronError {
        switch wire.code {
        case "PATRON_INVALIDO": .invalidPattern
        case "MATCH_TYPE_INVALIDO": .invalidMatchType
        case "REGEX_INVALIDA": .invalidRegex
        case "PRIORIDAD_INVALIDA": .invalidPriority
        // CLA-17: the 409 names the holder when it can; an unknown bucket keeps the plain case.
        case "PATRON_DUPLICADO": (wire.existente.flatMap { try? existente($0.value1) }).map { .duplicateOf($0) } ?? .duplicate
        case "CATEGORIA_NO_ENCONTRADA": .categoryNotFound
        case "PATRON_NO_ENCONTRADO": .patternNotFound
        default: .rejected(message: wire.message)
        }
    }
}
