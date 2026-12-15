import Foundation
import HTTPTypes
import OpenAPIRuntime

/// What screens need from the API. Screens depend on this protocol, never on
/// the generated types, so a spec change is absorbed here and tests can use a fake.
protocol MirachAPI: Sendable {
    /// Public `GET /version`: the deployed build of the API.
    func version() async throws -> VersionInfo
    /// `GET /api/auth/capabilities`: which providers can be offered. Needs only the API key.
    func authCapabilities() async throws -> AuthCapabilities
    /// `POST /api/auth/apple/token`. `nonce` is the RAW value; Apple was given its SHA-256.
    /// `nombre` only exists on the first authorization of the Apple ID. `authorizationCode` is the
    /// one-time code (5 minutes) the server trades for a revocable refresh token; optional, and
    /// sign-in works without it. Never log it.
    func signInWithApple(
        identityToken: String, nonce: String, nombre: String?, authorizationCode: String?
    ) async throws -> Session
    /// `POST /api/auth/google/token` with the ID token from Google's sheet. Never log it.
    func signInWithGoogle(idToken: String) async throws -> Session
    /// `POST /api/auth/login`: only the App Review account can use it (ADR-051). The server never
    /// says why a sign-in failed. Never log the password.
    func signInWithPassword(email: String, password: String) async throws -> Session
    /// `POST /api/auth/anonimo`: creates an account with no identity and answers its session, marked
    /// anonymous. Sends the same terms and privacy versions as the other sign-ins.
    func signInAnonymously() async throws -> Session
    /// `POST /api/cuenta/vincular/apple` (needs the anonymous session). Same fields as the Apple token
    /// route. Answers the NEW ordinary session that replaces the stored one. Throws
    /// `APIError.accountAlreadyExists` / `.accountNotAnonymous` for the 409 and
    /// `.linkProviderUnavailable` when the provider is off. Never log the credential.
    func linkWithApple(
        identityToken: String, nonce: String, nombre: String?, authorizationCode: String?
    ) async throws -> Session
    /// `POST /api/cuenta/vincular/google`. Same answers and errors as `linkWithApple`.
    func linkWithGoogle(idToken: String) async throws -> Session
    /// `POST /api/cuenta/fusionar` (needs the session of the account that receives the data):
    /// merges the anonymous account whose session token is `originToken` into it (ADR-014).
    /// `APIError.mergeOriginInvalid` for the 409 `ORIGEN_INVALIDO` (the parked data is gone) and
    /// `.mergeDestinationAnonymous` for `DESTINO_ANONIMO`. Never log `originToken`.
    func mergeAnonymousAccount(originToken: String) async throws
    /// `GET /api/auth/me`: validates the saved session.
    func currentUser() async throws -> CurrentUser
    /// `PATCH /api/perfil` with only the name; answers the updated identity.
    /// Throws `PerfilError.invalidName` for `NOMBRE_INVALIDO`.
    func updateNombre(_ nombre: String) async throws -> CurrentUser
    /// `POST /api/auth/logout`: revokes the session on the server. Throws on any failure; the
    /// caller signs out locally either way.
    func logout() async throws
    /// `DELETE /api/sesiones` (AUTH-06): revokes EVERY session of the account, this one included.
    /// Not best effort: throws on anything but 204 (409 `CUENTA_ANONIMA` included) so the caller
    /// stays signed in. A 401 throws `APIError.sessionExpired` after notifying the relay.
    func logoutEverywhere() async throws
    /// `DELETE /api/cuenta` with `{"confirmacion": confirmation}`. Throws `CuentaError` for the
    /// 400 the catalog names.
    func deleteAccount(confirmation: String) async throws
    /// `GET /api/movimientos/exportar` (PRI-04): every movement as the CSV the server built. The
    /// bytes are returned untouched (BOM included); the app never parses them.
    func exportarMovimientos() async throws -> Data
    /// `GET /api/resumen`. `nil` lets the API resolve the latest month with movements.
    func resumen(periodo: Periodo?) async throws -> ResumenMes
    /// `GET /api/resumen/lectura`: what the Inicio says about the month `resumen` returns for the
    /// same `periodo`. Throws like `resumen`; the screen ignores any failure.
    func lectura(periodo: Periodo?) async throws -> LecturaMes
    /// `GET /api/periodos`: months with movements, most recent first.
    func periodos() async throws -> [Periodo]
    /// `POST /api/ingestas/preview`: reads the statement and saves nothing. `password` only
    /// for a protected PDF. Throws `IngestaError` for the answers the catalog names.
    func previewIngesta(file: CartolaFile, password: String?) async throws -> CartolaPreview
    /// `GET /api/categorias`: the user's categories, for naming a row's classification and for
    /// choosing another one in the review.
    func categorias() async throws -> CatalogoCategorias
    /// `POST /api/categorias`: creates a category (with at most one pattern) from the review.
    /// Throws `CategoriaError` for the 400 and 409 the catalog names.
    func crearCategoria(_ new: NuevaCategoria) async throws -> CategoriaCatalogo
    /// `PATCH /api/categorias/{id}` with only the changed fields (`cambios` is never empty).
    /// Throws `CategoriaError` for the 400, 403, 404 and 409 the catalog names.
    func actualizarCategoria(id: String, cambios: CategoriaCambios) async throws -> CategoriaCatalogo
    /// `DELETE /api/categorias/{id}`: its patterns go with it and its movements move to the
    /// «Desconocido» of the same bucket. Throws `CategoriaError.notFound` or `.isInternal`.
    func eliminarCategoria(id: String) async throws
    /// `POST /api/patrones`; the category is identified by id. Throws `PatronError`.
    func crearPatron(categoriaId: String, patron: String, matchType: MatchType) async throws -> PatronCategoria
    /// `POST /api/patrones` with a CONTAINS text (CLA-14). With `moverDelPeriodo`, saving the pattern
    /// and moving the coinciding movements of that month are one transaction (CLA-15); without
    /// it nothing moves. Throws `PatronError` (`.duplicateOf` when the 409 names the holder).
    func crearPatron(categoriaId: String, patron: String, moverDelPeriodo: Periodo?) async throws -> PatronCreado
    /// `POST /api/patrones/vista-previa` without `periodo`: the API resolves the latest month with
    /// data, like the Resumen. Saves nothing. Throws `PatronError`.
    func vistaPreviaPatron(categoriaId: String, patron: String) async throws -> VistaPreviaPatron
    /// `PATCH /api/patrones/{id}` with only the changed fields. Throws `PatronError`.
    func actualizarPatron(id: String, cambios: PatronCambios) async throws -> PatronCategoria
    /// `DELETE /api/patrones/{id}`. Throws `PatronError.patternNotFound` for the 404.
    func eliminarPatron(id: String) async throws
    /// `GET /api/buckets/{bucket}/detalle`: the bucket's movements for a month, grouped by category.
    /// `periodo` is always one the app built or got from the API.
    func bucketDetalle(bucket: Bucket, periodo: Periodo) async throws -> BucketDetalle
    /// `PATCH /api/transacciones/{id}/categoria` with `{"categoriaId": ...}`: the category is
    /// identified by its id, never by name (ADR-042). Throws `ReclasificarError` for the 400 and
    /// 404 the catalog names.
    func reclasificar(transaccionId: String, categoriaId: String) async throws -> Reclasificacion
    /// The same PATCH; with `aplicarAParecidos` it also creates (or moves here) the suggested
    /// pattern and moves the similar movements of that month, in one transaction (CLA-03).
    func reclasificar(
        transaccionId: String, categoriaId: String, aplicarAParecidos: Periodo?
    ) async throws -> Reclasificacion
    /// `PATCH /api/transacciones/{id}/ignorado` with `{"ignorado": ...}` (MOV-04): marks the movement
    /// as ignored (it counts in no total) or counts it again. Answers the stored state. Throws
    /// `ReclasificarError.movementNotFound` for the 404.
    func marcarIgnorado(transaccionId: String, ignorado: Bool) async throws -> Bool
    /// `GET /api/transacciones/{id}/parecidos`: the suggested text for moving the movement to
    /// `categoriaId` and how many other movements of `periodo` would follow it.
    func parecidos(transaccionId: String, categoriaId: String, periodo: Periodo) async throws -> Parecidos
    /// `GET /api/ingresos/mes`: every income of the month, with its total and count. The
    /// response carries no month, so the model gets the `periodo` that was asked for.
    func ingresosMes(periodo: Periodo) async throws -> IngresosMes
    /// `GET /api/ingestas`: the imports, newest first (the order is kept as received).
    func cartolasSubidas() async throws -> [CartolaSubida]
    /// `DELETE /api/ingestas/{id}`: removes the import and its movements. Throws
    /// `EliminarCartolaError.notFound` for the 404.
    func eliminarCartola(id: String) async throws
    /// `GET /api/ingestas/{id}`: one import with its summary and movements.
    /// `CartolaDetalleError.notFound` for the 404.
    func cartolaDetalle(id: String) async throws -> CartolaDetalle
    /// `GET /api/consentimientos`: whether the statement-processing consent (PRI-02) is in force.
    func consentimientos() async throws -> Consentimientos
    /// `POST /api/consentimientos` with `{"tipo":"cartolas","version":LegalDocuments.version}`.
    func aceptarConsentimientoCartolas() async throws
    /// `DELETE /api/consentimientos/cartolas` (PRI-06): revokes the consent; idempotent.
    func revocarConsentimientoCartolas() async throws
    /// `POST /api/ingestas/commit`: the API reads the file again (it keeps no preview), so the
    /// same file and password go with it. `edits` holds only the rows the person reclassified.
    func commitIngesta(file: CartolaFile, password: String?, edits: [CartolaEdit]) async throws -> CartolaCommitResult
    /// `POST /api/eventos` with one `respuesta_te_sirvio` event (SOP-03). Throws on any failure:
    /// the caller decides that a lost answer is not worth an error.
    func enviarRespuestaTeSirvio(_ respuesta: RespuestaTeSirvio, ocurridoEn: Date) async throws
    /// `GET /api/perfil/presupuesto`: the budget profile in force.
    func perfilPresupuesto() async throws -> PerfilPresupuesto
    /// `PUT /api/perfil/presupuesto` with only `{"perfil": id}`; answers the stored profile.
    func guardarPerfilPresupuesto(_ perfil: PerfilPredefinido) async throws -> PerfilPresupuesto
    /// `GET /api/perfil/presupuesto`: the declared monthly income in whole pesos, `nil` when the
    /// person never declared one (PER-02).
    func ingresoDeclarado() async throws -> Int?
    /// `PUT /api/perfil/presupuesto` with `{"perfil": id, "ingresoDeclarado": "<pesos>"}`: the
    /// contract requires `perfil`, so the income of the onboarding travels with it.
    func guardarPerfilPresupuesto(
        _ perfil: PerfilPredefinido, ingresoDeclarado: Int
    ) async throws -> PerfilPresupuesto
    /// `GET /api/perfil/presupuesto`: profile, targets, cut-off day and declared income.
    func presupuestoActual() async throws -> PresupuestoActual
    /// `PUT /api/perfil/presupuesto` (PER-02): the new income in whole pesos next to the saved
    /// profile (and its targets when it is `personalizado`); `diaCorte` is left out so it stays.
    func guardarIngresoDeclarado(_ ingreso: Int, sobre actual: PresupuestoActual) async throws -> PresupuestoActual
    /// `PUT /api/perfil/presupuesto` (PER-08): the new cut-off day (1 to 28) next to the saved
    /// profile; `ingresoDeclarado` is left out so it stays.
    func guardarDiaCorte(_ dia: Int, sobre actual: PresupuestoActual) async throws -> PresupuestoActual
    /// `GET /api/plan`: the plan of the account, decided by the API.
    func plan() async throws -> PlanCuenta
    /// `POST /api/movimientos` (MOV-02): saves a movement typed by hand and answers its id. Throws
    /// `MovimientoManualError.rejected` for the 400 (its `code` names the field) and
    /// `APIError.plusRequired` for the 403.
    @discardableResult
    func registrarMovimiento(_ nuevo: MovimientoManualNuevo) async throws -> String
    /// `DELETE /api/movimientos/{id}` (MOV-09): removes a movement typed by hand. Throws
    /// `ReclasificarError.movementNotFound` for the 404 (it no longer exists, or it is not manual).
    func eliminarMovimiento(id: String) async throws
    /// `GET /api/traspasos/sugeridos` (rule 4): the pairs of the month that look like a transfer
    /// between the person's own accounts. `nil` lets the API resolve the latest month. Throws
    /// `APIError.plusRequired` for a month the free plan does not see.
    func traspasosSugeridos(periodo: Periodo?) async throws -> TraspasosSugeridos
    /// `POST /api/traspasos` `{cargoId, abonoId}`: confirms the pair and answers the id of the
    /// transfer (what «Deshacer» deletes). Throws `TraspasoError` for the 400, 404 and 409.
    func confirmarTraspaso(cargoId: String, abonoId: String) async throws -> String
    /// `DELETE /api/traspasos/{id}`: undoes a confirmed transfer. Throws `TraspasoError.movementNotFound`.
    func deshacerTraspaso(id: String) async throws
    /// `POST /api/traspasos/descartados` `{cargoId, abonoId}`: the pair is never suggested again.
    /// Idempotent and permanent: there is no endpoint to undo it. Throws `TraspasoError`.
    func descartarTraspaso(cargoId: String, abonoId: String) async throws
}

/// Fallbacks for conformers that only fake the API (the UI-test stub): the plain calls keep
/// working and the learning features (CLA-03, CLA-15) report themselves unavailable, which the
/// screens treat as "nothing to offer". `OpenAPIMirachAPI` implements every one of them.
extension MirachAPI {
    func exportarMovimientos() async throws -> Data {
        throw APIError.badStatus(501)
    }

    func signInAnonymously() async throws -> Session {
        throw APIError.badStatus(501)
    }

    func linkWithApple(
        identityToken: String, nonce: String, nombre: String?, authorizationCode: String?
    ) async throws -> Session {
        throw APIError.badStatus(501)
    }

    func linkWithGoogle(idToken: String) async throws -> Session {
        throw APIError.badStatus(501)
    }

    func mergeAnonymousAccount(originToken: String) async throws {
        throw APIError.badStatus(501)
    }

    func crearPatron(categoriaId: String, patron: String, moverDelPeriodo: Periodo?) async throws -> PatronCreado {
        guard moverDelPeriodo == nil else { throw APIError.badStatus(501) }
        let created = try await crearPatron(categoriaId: categoriaId, patron: patron, matchType: .contains)
        return PatronCreado(patron: created, movidos: 0)
    }

    func vistaPreviaPatron(categoriaId: String, patron: String) async throws -> VistaPreviaPatron {
        throw APIError.badStatus(501)
    }

    func reclasificar(
        transaccionId: String, categoriaId: String, aplicarAParecidos: Periodo?
    ) async throws -> Reclasificacion {
        guard aplicarAParecidos == nil else { throw APIError.badStatus(501) }
        return try await reclasificar(transaccionId: transaccionId, categoriaId: categoriaId)
    }

    func parecidos(transaccionId: String, categoriaId: String, periodo: Periodo) async throws -> Parecidos {
        throw APIError.badStatus(501)
    }

    func marcarIgnorado(transaccionId: String, ignorado: Bool) async throws -> Bool {
        throw APIError.badStatus(501)
    }

    func perfilPresupuesto() async throws -> PerfilPresupuesto {
        throw APIError.badStatus(501)
    }

    func guardarPerfilPresupuesto(_ perfil: PerfilPredefinido) async throws -> PerfilPresupuesto {
        throw APIError.badStatus(501)
    }

    func ingresoDeclarado() async throws -> Int? {
        throw APIError.badStatus(501)
    }

    func guardarPerfilPresupuesto(
        _ perfil: PerfilPredefinido, ingresoDeclarado: Int
    ) async throws -> PerfilPresupuesto {
        throw APIError.badStatus(501)
    }

    func presupuestoActual() async throws -> PresupuestoActual {
        throw APIError.badStatus(501)
    }

    func guardarIngresoDeclarado(_ ingreso: Int, sobre actual: PresupuestoActual) async throws -> PresupuestoActual {
        throw APIError.badStatus(501)
    }

    func guardarDiaCorte(_ dia: Int, sobre actual: PresupuestoActual) async throws -> PresupuestoActual {
        throw APIError.badStatus(501)
    }

    func plan() async throws -> PlanCuenta {
        throw APIError.badStatus(501)
    }

    func registrarMovimiento(_ nuevo: MovimientoManualNuevo) async throws -> String {
        throw APIError.badStatus(501)
    }

    func eliminarMovimiento(id: String) async throws {
        throw APIError.badStatus(501)
    }

    func traspasosSugeridos(periodo: Periodo?) async throws -> TraspasosSugeridos {
        throw APIError.badStatus(501)
    }

    func confirmarTraspaso(cargoId: String, abonoId: String) async throws -> String {
        throw APIError.badStatus(501)
    }

    func deshacerTraspaso(id: String) async throws {
        throw APIError.badStatus(501)
    }

    func descartarTraspaso(cargoId: String, abonoId: String) async throws {
        throw APIError.badStatus(501)
    }
}

enum APIError: Error, Equatable {
    /// The server answered with a status the app has no specific handling for (e.g. 503).
    case badStatus(Int)
    /// 401 `SESION_INVALIDA` on an authenticated call: the session is gone, sign in again.
    case sessionExpired
    /// 401 `API_KEY_INVALIDA`: the app's client key is missing or wrong. Signing in
    /// again cannot fix it, so it is NOT a session expiry.
    case apiKeyRejected
    /// 401 `CREDENCIALES_INVALIDAS` on a sign-in endpoint (the server never says why).
    case invalidCredentials
    /// 404 on the Apple token endpoint: Sign in with Apple is switched off on the server.
    case appleSignInUnavailable
    /// 404 on the Google token endpoint: Google sign-in for the apps is switched off on the server.
    case googleSignInUnavailable
    /// 429: too many attempts.
    case rateLimited
    /// 409 `CUENTA_YA_EXISTE` on a link: the Apple or Google identity already owns an account.
    /// Nothing was written; the anonymous data is untouched.
    case accountAlreadyExists
    /// 409 `CUENTA_NO_ANONIMA` on a link: the caller already has a sign-in method.
    case accountNotAnonymous
    /// 404 on a link route: that provider is switched off on the server.
    case linkProviderUnavailable
    /// 409 `ORIGEN_INVALIDO` on a merge: the parked session is unknown, expired, not anonymous or
    /// the caller's own. Nothing was written and it will never succeed.
    case mergeOriginInvalid
    /// 409 `DESTINO_ANONIMO` on a merge: the caller is itself an anonymous account.
    case mergeDestinationAnonymous
    /// 403 `PLAN_PLUS_REQUERIDO`: the free plan does not include what was asked (PLA-01, S9). Nothing
    /// was read or written. `message` is the server's own text; the screens offer the plans.
    case plusRequired(message: String)
}

/// `MirachAPI` backed by the generated OpenAPI client.
struct OpenAPIMirachAPI: MirachAPI {
    let client: Client
    let currentToken: @Sendable () -> String?
    let onSessionExpired: @Sendable (String) -> Void
    /// What the generated client was built with, for the few requests it cannot encode.
    let serverURL: URL
    let transport: any ClientTransport
    let middlewares: [any ClientMiddleware]

    /// `onSessionExpired` is called with the token that was rejected whenever an authenticated
    /// call gets `SESION_INVALIDA`: the single place that notices an expired session, so no
    /// screen has to remember to handle it (catalog: "sesión vencida"). `currentToken` is read
    /// when the call starts, so a late answer is attributed to the session it was sent with.
    init(
        serverURL: URL,
        transport: any ClientTransport,
        middlewares: [any ClientMiddleware] = [],
        currentToken: @escaping @Sendable () -> String? = { nil },
        onSessionExpired: @escaping @Sendable (String) -> Void = { _ in }
    ) {
        client = Client(serverURL: serverURL, transport: transport, middlewares: middlewares)
        self.serverURL = serverURL
        self.transport = transport
        self.middlewares = middlewares
        self.currentToken = currentToken
        self.onSessionExpired = onSessionExpired
    }

    func version() async throws -> VersionInfo {
        do {
            let output = try await client.get_sol_version()
            switch output {
            case .ok(let ok):
                let body = try ok.body.json
                return VersionInfo(version: body.version, commit: body.commit)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            // The generated client wraps everything in ClientError; screens map the real cause.
            throw error.underlyingError
        }
    }

    func authCapabilities() async throws -> AuthCapabilities {
        do {
            switch try await client.get_sol_api_sol_auth_sol_capabilities() {
            case .ok(let ok):
                let body = try ok.body.json
                return AuthCapabilities(
                    appleLoginEnabled: body.appleLoginEnabled,
                    googleLoginMobileEnabled: body.googleLoginMobileEnabled,
                    passwordLoginEnabled: body.passwordLoginEnabled
                )
            case .unauthorized:
                throw APIError.apiKeyRejected
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func signInWithApple(
        identityToken: String, nonce: String, nombre: String?, authorizationCode: String?
    ) async throws -> Session {
        do {
            let body = Operations.post_sol_api_sol_auth_sol_apple_sol_token.Input.Body.jsonPayload(
                authorizationCode: authorizationCode, identityToken: identityToken, nombre: nombre, nonce: nonce,
                versionPrivacidad: LegalDocuments.version, versionTerminos: LegalDocuments.version
            )
            switch try await client.post_sol_api_sol_auth_sol_apple_sol_token(body: .json(body)) {
            case .ok(let ok):
                let login = try ok.body.json
                return Session(
                    token: login.token,
                    userId: login.userId,
                    expiresAt: try Self.parseExpiry(login.expiresAt)
                )
            case .unauthorized(let unauthorized):
                // A failed sign-in is never "session expired": there is no session yet.
                switch try unauthorized.body.json.code {
                case .API_KEY_INVALIDA: throw APIError.apiKeyRejected
                case .CREDENCIALES_INVALIDAS: throw APIError.invalidCredentials
                }
            case .notFound:
                throw APIError.appleSignInUnavailable
            case .tooManyRequests:
                throw APIError.rateLimited
            case .badRequest:
                throw APIError.badStatus(400)
            case .serviceUnavailable:
                throw APIError.badStatus(503)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            // 400 and 503 have a documented body, but a proxy in front of the API can answer
            // them with its own. The app only needs the status, so a body it cannot decode
            // must not hide it.
            if let status = error.response?.status.code, status == 400 || status == 503 {
                throw APIError.badStatus(status)
            }
            throw error.underlyingError
        }
    }

    func signInWithGoogle(idToken: String) async throws -> Session {
        do {
            let body = Operations.post_sol_api_sol_auth_sol_google_sol_token.Input.Body.jsonPayload(
                idToken: idToken,
                versionPrivacidad: LegalDocuments.version, versionTerminos: LegalDocuments.version
            )
            switch try await client.post_sol_api_sol_auth_sol_google_sol_token(body: .json(body)) {
            case .ok(let ok):
                let login = try ok.body.json
                return Session(
                    token: login.token, userId: login.userId, expiresAt: try Self.parseExpiry(login.expiresAt)
                )
            case .unauthorized(let unauthorized):
                // A failed sign-in is never "session expired": there is no session yet.
                switch try unauthorized.body.json.code {
                case .API_KEY_INVALIDA: throw APIError.apiKeyRejected
                case .CREDENCIALES_INVALIDAS: throw APIError.invalidCredentials
                }
            case .notFound:
                throw APIError.googleSignInUnavailable
            case .tooManyRequests:
                throw APIError.rateLimited
            case .badRequest:
                throw APIError.badStatus(400)
            case .serviceUnavailable:
                throw APIError.badStatus(503)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            // Same as Apple: a proxy's own 400 or 503 body must not hide the status.
            if let status = error.response?.status.code, status == 400 || status == 503 {
                throw APIError.badStatus(status)
            }
            throw error.underlyingError
        }
    }

    func signInWithPassword(email: String, password: String) async throws -> Session {
        do {
            let body = Operations.post_sol_api_sol_auth_sol_login.Input.Body.jsonPayload(
                email: email, password: password
            )
            switch try await client.post_sol_api_sol_auth_sol_login(body: .json(body)) {
            case .ok(let ok):
                let login = try ok.body.json
                return Session(
                    token: login.token, userId: login.userId, expiresAt: try Self.parseExpiry(login.expiresAt)
                )
            case .unauthorized(let unauthorized):
                // A failed sign-in is never "session expired": there is no session yet.
                switch try unauthorized.body.json.code {
                case .API_KEY_INVALIDA: throw APIError.apiKeyRejected
                case .CREDENCIALES_INVALIDAS: throw APIError.invalidCredentials
                }
            case .tooManyRequests:
                throw APIError.rateLimited
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func currentUser() async throws -> CurrentUser {
        let sentToken = currentToken()
        do {
            switch try await client.get_sol_api_sol_auth_sol_me() {
            case .ok(let ok):
                let me = try ok.body.json
                return CurrentUser(userId: me.userId, nombre: me.nombre, email: me.email)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func updateNombre(_ nombre: String) async throws -> CurrentUser {
        let sentToken = currentToken()
        do {
            // Only the name: `email` needs the current password and the app never changes it.
            switch try await client.patch_sol_api_sol_perfil(body: .json(.init(nombre: nombre))) {
            case .ok(let ok):
                let me = try ok.body.json
                return CurrentUser(userId: me.userId, nombre: me.nombre, email: me.email)
            case .badRequest(let bad):
                if try bad.body.json.code == "NOMBRE_INVALIDO" { throw PerfilError.invalidName }
                throw APIError.badStatus(400)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .forbidden:
                // Only an email change is refused with 403, and the app never sends one.
                throw APIError.badStatus(403)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func logout() async throws {
        do {
            switch try await client.post_sol_api_sol_auth_sol_logout() {
            case .noContent:
                return
            case .unauthorized:
                // Public endpoint: its only 401 is the client key.
                throw APIError.apiKeyRejected
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func logoutEverywhere() async throws {
        let sentToken = currentToken()
        do {
            switch try await client.delete_sol_api_sol_sesiones() {
            case .noContent:
                return
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .conflict:
                // CUENTA_ANONIMA: nothing was revoked; the caller reports a failure.
                throw APIError.badStatus(409)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func deleteAccount(confirmation: String) async throws {
        let sentToken = currentToken()
        do {
            switch try await client.delete_sol_api_sol_cuenta(body: .json(.init(confirmacion: confirmation))) {
            case .noContent:
                return
            case .badRequest(let bad):
                if try bad.body.json.code == "CONFIRMACION_INVALIDA" { throw CuentaError.confirmationRejected }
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

    func resumen(periodo: Periodo?) async throws -> ResumenMes {
        let sentToken = currentToken()
        do {
            switch try await client.get_sol_api_sol_resumen(query: .init(periodo: periodo?.apiValue)) {
            case .ok(let ok):
                return try ResumenMapper.map(try ok.body.json)
            case .badRequest:
                // The app only sends periods it built itself: a 400 is a bug, not a user error.
                throw APIError.badStatus(400)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .forbidden(let forbidden):
                // A month outside the free plan window (S14): the screens offer the plans.
                throw APIError.plusRequired(message: try forbidden.body.json.message)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func lectura(periodo: Periodo?) async throws -> LecturaMes {
        let sentToken = currentToken()
        do {
            switch try await client.get_sol_api_sol_resumen_sol_lectura(query: .init(periodo: periodo?.apiValue)) {
            case .ok(let ok):
                return try LecturaMesMapper.map(try ok.body.json)
            case .badRequest:
                // The app only sends periods it built itself: a 400 is a bug, not a user error.
                throw APIError.badStatus(400)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .forbidden(let forbidden):
                throw APIError.plusRequired(message: try forbidden.body.json.message)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func periodos() async throws -> [Periodo] {
        let sentToken = currentToken()
        do {
            switch try await client.get_sol_api_sol_periodos() {
            case .ok(let ok):
                return try ok.body.json.periodos.map { text in
                    guard let periodo = Periodo(text) else { throw ResumenMapper.malformed("periodo \(text)") }
                    return periodo
                }
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    /// Every authenticated endpoint funnels its 401 through here, so the expired-session
    /// notification lives in exactly one place.
    func rejection(
        code: Components.Schemas.UnauthorizedResponse.codePayload,
        sentToken: String?
    ) -> APIError {
        switch code {
        case .SESION_INVALIDA:
            if let sentToken { onSessionExpired(sentToken) }
            return .sessionExpired
        case .API_KEY_INVALIDA:
            return .apiKeyRejected
        }
    }

    /// The API sends `expiresAt` as ISO 8601 with milliseconds ("2026-10-04T12:00:00.000Z").
    static func parseExpiry(_ text: String) throws -> Date {
        let withFraction = Date.ISO8601FormatStyle(includingFractionalSeconds: true)
        if let date = try? withFraction.parse(text) { return date }
        if let date = try? Date.ISO8601FormatStyle().parse(text) { return date }
        throw DecodingError.dataCorrupted(
            .init(codingPath: [], debugDescription: "expiresAt is not an ISO 8601 date")
        )
    }
}

/// Own-account transfers (rule 4). Declared here, with the other adapters of the protocol.
extension OpenAPIMirachAPI {
    func traspasosSugeridos(periodo: Periodo?) async throws -> TraspasosSugeridos {
        let sentToken = currentToken()
        do {
            switch try await client.get_sol_api_sol_traspasos_sol_sugeridos(query: .init(periodo: periodo?.apiValue)) {
            case .ok(let ok):
                return try TraspasosMapper.map(try ok.body.json)
            case .badRequest:
                // The app only sends periods it built itself: a bug, not a user error.
                throw APIError.badStatus(400)
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .forbidden(let forbidden):
                // A month outside the free plan window (S14): the screens offer the plans.
                throw APIError.plusRequired(message: try forbidden.body.json.message)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func confirmarTraspaso(cargoId: String, abonoId: String) async throws -> String {
        let sentToken = currentToken()
        do {
            let input = Operations.post_sol_api_sol_traspasos.Input(
                body: .json(.init(abonoId: abonoId, cargoId: cargoId))
            )
            switch try await client.post_sol_api_sol_traspasos(input) {
            case .created(let created):
                return try created.body.json.id
            case .badRequest:
                throw TraspasoError.criteriaNotMet
            case .notFound:
                throw TraspasoError.movementNotFound
            case .conflict:
                throw TraspasoError.alreadyInTransfer
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func deshacerTraspaso(id: String) async throws {
        let sentToken = currentToken()
        do {
            switch try await client.delete_sol_api_sol_traspasos_sol__lcub_id_rcub_(.init(path: .init(id: id))) {
            case .noContent:
                return
            case .notFound:
                throw TraspasoError.movementNotFound
            case .unauthorized(let unauthorized):
                throw rejection(code: try unauthorized.body.json.code, sentToken: sentToken)
            case .undocumented(let statusCode, _):
                throw APIError.badStatus(statusCode)
            }
        } catch let error as ClientError {
            throw error.underlyingError
        }
    }

    func descartarTraspaso(cargoId: String, abonoId: String) async throws {
        let sentToken = currentToken()
        do {
            let input = Operations.post_sol_api_sol_traspasos_sol_descartados.Input(
                body: .json(.init(abonoId: abonoId, cargoId: cargoId))
            )
            switch try await client.post_sol_api_sol_traspasos_sol_descartados(input) {
            case .noContent:
                return
            case .badRequest:
                throw TraspasoError.criteriaNotMet
            case .notFound:
                throw TraspasoError.movementNotFound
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
