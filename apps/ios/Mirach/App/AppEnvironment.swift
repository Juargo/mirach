import Foundation
import OpenAPIRuntime
import OpenAPIURLSession
import os

/// Composition root: decides which concrete dependencies the app uses.
enum AppEnvironment {
    /// UI tests launch the app with these arguments to avoid the real network.
    /// Duplicated as literals in MirachUITests.swift (separate bundle, cannot import this).
    static let stubbedClientArgument = "-uiTestStubbedClient"
    /// With the stub: start with a saved session, as if the person had signed in before.
    static let savedSessionArgument = "-uiTestSavedSession"
    /// With the stub: pretend `MIRACH_API_KEY` is empty, to see the configuration error screen.
    static let missingAPIKeyArgument = "-uiTestMissingAPIKey"
    /// With the stub: the server enables the App Review password form (ADR-051).
    static let passwordLoginArgument = "-uiTestPasswordLogin"
    /// With the stub: the person has not accepted the statement-processing consent (PRI-02) yet.
    static let noCartolasConsentArgument = "-uiTestNoCartolasConsent"
    /// With the stub: the free account has already used the banks its plan allows (IMP-24).
    static let bankLimitArgument = "-uiTestBankLimit"
    /// Debug builds only: `-uiTestFixturePath <file>` makes the Subir screen offer a button that
    /// picks that file, because XCUITest cannot drive the system document picker.
    static let fixturePathArgument = "-uiTestFixturePath"

    private static let logger = Logger(subsystem: "app.mirachbudget.ios", category: "configuration")

    /// Everything the root view needs.
    struct Dependencies {
        let api: any MirachAPI
        let store: any SessionStore
        let session: SessionController
        let expiryRelay: SessionExpiryRelay
        /// Private copies of the statement being uploaded.
        let staging: any CartolaStaging
        /// The upload flow, built once here so SwiftUI re-creating views never rebuilds it
        /// (a rebuilt one would lose the file and password of a flow in progress).
        let subir: SubirCartolaViewModel
        /// Whether the signed-in account starts with the first-use onboarding.
        let onboarding: OnboardingGate
        /// Non-nil when the build cannot work; the root view then shows an error screen.
        let configurationProblem: ConfigurationCheck.Problem?
        /// Google's sheet; `nil` hides "Continuar con Google" (no client ID in this build, or UI tests).
        var googleSignIn: (any GoogleSignInLauncher)? = nil
        /// The store; `nil` hides every link to the plans (no RevenueCat key in this build).
        var purchases: (any PlusPurchases)? = nil
        /// Which imports already had their «¿Te sirvió este resumen?» card handled.
        var teSirvioStore: any TeSirvioHandledStore = InMemoryTeSirvioHandledStore()
    }

    /// `transport`, `store` and `purchases` exist so tests can wire the real middleware and
    /// adapter to fakes; the app passes none.
    @MainActor
    static func make(
        arguments: [String] = ProcessInfo.processInfo.arguments,
        apiKey: String = AppConfiguration.apiKey,
        store: (any SessionStore)? = nil,
        transport: (any ClientTransport)? = nil,
        staging: (any CartolaStaging)? = nil,
        purchases: (any PlusPurchases)? = nil,
        onboardingStore: (any OnboardingSeenStore)? = nil
    ) -> Dependencies {
        let relay = SessionExpiryRelay()
        let staging = staging ?? TemporaryCartolaStaging()
        // Once per launch, before any flow exists: copies left by a run that was killed midway.
        staging.purgeAll()

        if arguments.contains(stubbedClientArgument) {
            let stubStore = InMemorySessionStore(
                session: arguments.contains(savedSessionArgument) ? StubMirachAPI.savedSession : nil
            )
            let api = StubMirachAPI(
                passwordLoginEnabled: arguments.contains(passwordLoginArgument),
                consent: StubConsent(inForce: !arguments.contains(noCartolasConsentArgument)),
                bankLimitReached: arguments.contains(bankLimitArgument)
            )
            let subir = SubirCartolaViewModel(api: api, staging: staging)
            let session = SessionController(api: api, store: stubStore)
            session.onSessionEnded = { subir.endSession() }
            return Dependencies(
                api: api,
                store: stubStore,
                session: session,
                expiryRelay: relay,
                staging: staging,
                subir: subir,
                // Forgotten with the process: each UI test starts with nothing seen.
                onboarding: OnboardingGate(api: api, store: InMemoryOnboardingSeenStore()),
                configurationProblem: arguments.contains(missingAPIKeyArgument) ? .missingAPIKey : nil,
                purchases: StubPlusPurchases()
            )
        }

        let store = store ?? KeychainSessionStore()
        let problem = ConfigurationCheck.problem(apiKey: apiKey)
        if problem != nil { reportMissingAPIKey() }

        let api = OpenAPIMirachAPI(
            serverURL: AppConfiguration.apiBaseURL,
            transport: transport ?? defaultTransport(),
            // Reads the token from the store on every request, so sign-in and sign-out
            // take effect immediately without rebuilding the client.
            middlewares: [APIAuthMiddleware(apiKey: apiKey, sessionToken: { store.load()?.token })],
            currentToken: { store.load()?.token },
            // A 401 on an authenticated call lands here, in one place, naming the rejected token.
            onSessionExpired: { relay.fire(token: $0) }
        )
        let session = SessionController(api: api, store: store)
        relay.connect { token in await session.sessionExpired(token: token) }
        let subir = SubirCartolaViewModel(api: api, staging: staging)
        // The file copy and the PDF password belong to the person: they go with the session
        // (sign-out, 401, account deletion), not only when a view happens to disappear.
        let purchases = purchases ?? RevenueCatPurchases.fromBundle()
        session.onSessionEnded = {
            subir.endSession()
            // The store must not keep selling for the account that just left.
            Task { await purchases?.sessionEnded() }
        }
        return Dependencies(
            api: api, store: store, session: session, expiryRelay: relay,
            staging: staging, subir: subir,
            onboarding: OnboardingGate(api: api, store: onboardingStore ?? FileOnboardingSeenStore()),
            configurationProblem: problem,
            googleSignIn: GoogleSDKSignIn.fromBundle(),
            purchases: purchases,
            teSirvioStore: FileTeSirvioHandledStore()
        )
    }

    /// The file named by `-uiTestFixturePath`, in Debug builds only (never in a release).
    static func uiTestFixtureURL(arguments: [String] = ProcessInfo.processInfo.arguments) -> URL? {
        #if DEBUG
        guard let index = arguments.firstIndex(of: fixturePathArgument), arguments.indices.contains(index + 1) else {
            return nil
        }
        return URL(fileURLWithPath: arguments[index + 1])
        #else
        return nil
        #endif
    }

    private static func defaultTransport() -> any ClientTransport {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.timeoutIntervalForRequest = AppConfiguration.requestTimeout
        return URLSessionTransport(configuration: .init(session: URLSession(configuration: configuration)))
    }

    private static func reportMissingAPIKey() {
        logger.error("MIRACH_API_KEY is empty: copy Config/Secrets.example.xcconfig to Secrets.xcconfig and set it.")
        #if DEBUG
        // Crash early in development so it cannot go unnoticed; Release builds show an error
        // screen instead. Skipped while unit tests run (the test host has no key either).
        if ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] == nil {
            assertionFailure("MIRACH_API_KEY is empty. See apps/ios/README.md, \"Clave de la API y sesión\".")
        }
        #endif
    }
}

/// Canned API used by UI tests (see `stubbedClientArgument`). Lives in the app
/// target because XCUITest runs the app as a separate process and can only
/// influence it through launch arguments.
struct StubMirachAPI: MirachAPI {
    /// The session a UI test starts with when it passes `savedSessionArgument`.
    static let savedSession = Session(
        token: "stub-token", userId: "stub-user", expiresAt: Date(timeIntervalSince1970: 4_000_000_000)
    )

    func enviarRespuestaTeSirvio(_ respuesta: RespuestaTeSirvio, ocurridoEn: Date) async throws {}

    func version() async throws -> VersionInfo {
        VersionInfo(version: "0.0.0-stub", commit: "stub123")
    }

    /// `-uiTestPasswordLogin` turns the review password form on.
    var passwordLoginEnabled = false

    /// Whether the `cartolas` consent is in force; `-uiTestNoCartolasConsent` starts without it.
    var consent = StubConsent(inForce: true)

    /// `-uiTestBankLimit`: the account already uses the banks the free plan allows.
    var bankLimitReached = false

    /// The free plan with the Fundador purchase on sale, so UI tests can open the plans screen.
    func plan() async throws -> PlanCuenta {
        PlanCuenta(
            esPlus: false, origen: nil, venceEn: nil, renueva: false, producto: nil, tienda: nil,
            prueba: nil, fundador: PlanCuenta.Fundador(cuposTotales: 100, cuposDisponibles: 40),
            bancos: bankLimitReached ? .init(maximo: 2, usados: ["Banco de Chile", "BancoEstado"]) : nil
        )
    }

    func consentimientos() async throws -> Consentimientos {
        Consentimientos(cartolasVigente: consent.inForce)
    }

    func aceptarConsentimientoCartolas() async throws {
        consent.accept()
    }

    func revocarConsentimientoCartolas() async throws {
        consent.revoke()
    }

    /// The only credentials the stub accepts.
    static let reviewEmail = "revisor@example.com"
    static let reviewPassword = "correcta"

    func authCapabilities() async throws -> AuthCapabilities {
        AuthCapabilities(appleLoginEnabled: true, passwordLoginEnabled: passwordLoginEnabled)
    }

    func signInWithPassword(email: String, password: String) async throws -> Session {
        guard passwordLoginEnabled, email == Self.reviewEmail, password == Self.reviewPassword else {
            throw APIError.invalidCredentials
        }
        return Self.savedSession
    }

    func signInWithApple(
        identityToken: String, nonce: String, nombre: String?, authorizationCode: String?
    ) async throws -> Session {
        // Sign in with Apple cannot be automated, so UI tests never reach this.
        throw APIError.invalidCredentials
    }

    func signInWithGoogle(idToken: String) async throws -> Session {
        // The stub offers no Google button, so UI tests never reach this.
        throw APIError.invalidCredentials
    }

    func currentUser() async throws -> CurrentUser {
        CurrentUser(userId: "stub-user", nombre: "Persona de prueba", email: "persona@example.com")
    }

    func updateNombre(_ nombre: String) async throws -> CurrentUser {
        let name = nombre.trimmingCharacters(in: .whitespaces)
        guard !name.isEmpty, name.count <= 80 else { throw PerfilError.invalidName }
        return CurrentUser(userId: "stub-user", nombre: name, email: "persona@example.com")
    }

    func logout() async throws {}
    func logoutEverywhere() async throws {}

    /// Like the server: only the exact word deletes.
    func deleteAccount(confirmation: String) async throws {
        guard confirmation == "ELIMINAR" else { throw CuentaError.confirmationRejected }
    }

    /// A fixed export in the server's format (BOM, `;`, CRLF): enough to see the share sheet.
    func exportarMovimientos() async throws -> Data {
        let text = "\u{FEFF}Fecha;Descripción;Monto;Bloque;Categoría;Origen;Ignorado\r\n"
            + "2026-09-02;RESTAURANT LA PUNTA;-118500;Gustos;Restaurantes;Banco de Chile;No\r\n"
        return Data(text.utf8)
    }

    /// Three months: a normal one (a bucket without state), a quieter one, and one with no income.
    func periodos() async throws -> [Periodo] {
        ["2026-09", "2026-08", "2026-07"].compactMap(Periodo.init)
    }

    /// A file whose name contains "protegida" behaves like a protected PDF whose password is
    /// `StubMirachAPI.pdfPassword`; any other file previews fine.
    static let pdfPassword = "correcta"

    /// Statement of the stub: row 1 has no suggestion, row 3 is an income, rows 5 and 6 were
    /// already loaded. Dates are the first days of October 2026 (UTC midnight, as the API sends).
    private static let rows: [CartolaRow] = {
        func row(
            _ index: Int, _ description: String, cargo: Int = 0, abono: Int = 0, duplicate: Bool = false,
            _ suggestion: CartolaRow.Suggestion?
        ) -> CartolaRow {
            CartolaRow(
                rowIndex: index, fecha: Date(timeIntervalSince1970: 1_790_985_600 + Double(index) * 86_400),
                descripcion: description, cargo: cargo, abono: abono, esDuplicado: duplicate, sugerido: suggestion
            )
        }
        return [
            row(0, "COMPRA LIDER EXPRESS PROVIDENCIA", cargo: 25_990, .init(bucket: .necesidades, categoriaId: "stub-nec-super")),
            row(1, "TRANSF A JUAN PEREZ", cargo: 40_000, nil),
            row(2, "RESTAURANT LA PUNTA", cargo: 18_500, .init(bucket: .deseos, categoriaId: "stub-des-rest")),
            row(3, "ABONO SUELDO", abono: 1_200_000, nil),
            row(4, "NETFLIX.COM", cargo: 9_990, .init(bucket: .deseos, categoriaId: "stub-des-susc")),
            row(5, "COPEC ESTACION 114", cargo: 30_000, duplicate: true, .init(bucket: .necesidades, categoriaId: "stub-nec-transp")),
            row(6, "METRO DE SANTIAGO", cargo: 1_650, duplicate: true, .init(bucket: .necesidades, categoriaId: "stub-nec-transp")),
            // Two more transfers to the same person: a pattern made from row 1 matches them.
            row(7, "TRANSF A JUAN PEREZ", cargo: 15_000, nil),
            row(8, "TRANSF A JUAN PEREZ", cargo: 22_000, nil),
        ]
    }()

    /// The stub's catalog: what the review, the bucket detail and Categorías all read and write.
    let catalogStore = StubCatalog()
    /// The month's movements; the Resumen and the bucket detail both read them.
    let ledger = StubLedger()
    /// The imports "Cartolas subidas" lists.
    let cartolas = StubCartolas()

    func previewIngesta(file: CartolaFile, password: String?) async throws -> CartolaPreview {
        try checkPassword(file: file, password: password)
        let rows = catalogStore.apply(to: Self.rows)
        return CartolaPreview(
            banco: "Banco de Chile", tipoCuenta: "Cuenta Corriente", numeroCuenta: "00-123-45678-09",
            totalFilas: rows.count, duplicados: 2, nuevas: rows.count - 2, filas: rows,
            clasificacion: Self.classify(rows, catalog: catalogStore.all)
        )
    }

    /// The summary the real server computes (`resumen.clasificacion`), from the stub's rows: duplicates
    /// out, incomes apart, a row without suggestion lands in Deseos · Desconocido, categories by total.
    private static func classify(_ rows: [CartolaRow], catalog: [CategoriaCatalogo]) -> ClasificacionPreview {
        let fallback = catalog.first { $0.bucket == .deseos && $0.esInterna }
        let live = rows.filter { !$0.esDuplicado }
        let incomes = live.filter { $0.cargo == 0 && $0.abono > 0 }
        let spend = live.filter { !($0.cargo == 0 && $0.abono > 0) }
        var desconocidos = 0
        var groups: [Bucket: [String?: [CartolaRow]]] = [:]
        for row in spend {
            let bucket = row.sugerido?.bucket ?? .deseos
            let categoryId = row.sugerido?.categoriaId ?? fallback?.id
            if categoryId == nil || categoryId == fallback?.id { desconocidos += 1 }
            groups[bucket, default: [:]][categoryId, default: []].append(row)
        }
        let buckets = Bucket.allCases.compactMap { bucket -> ClasificacionPreview.BucketGroup? in
            guard let byCategory = groups[bucket] else { return nil }
            let categories = byCategory
                .map { id, rows in
                    ClasificacionPreview.Categoria(
                        categoriaId: id, nombre: catalog.first { $0.id == id }?.nombre ?? "Desconocido",
                        cantidad: rows.count, total: rows.reduce(0) { $0 + $1.cargo },
                        filas: rows.map(\.rowIndex).sorted()
                    )
                }
                .sorted { $0.total != $1.total ? $0.total > $1.total : $0.nombre < $1.nombre }
            return ClasificacionPreview.BucketGroup(
                bucket: bucket, cantidad: categories.reduce(0) { $0 + $1.cantidad },
                total: categories.reduce(0) { $0 + $1.total }, categorias: categories
            )
        }
        return ClasificacionPreview(
            ingresos: .init(cantidad: incomes.count, total: incomes.reduce(0) { $0 + $1.abono }),
            buckets: buckets, desconocidos: desconocidos
        )
    }

    func categorias() async throws -> CatalogoCategorias {
        CatalogoCategorias(categorias: catalogStore.all.map(withLedgerCount))
    }

    /// The stored count is never trusted: every answer that carries a category reads it from the
    /// ledger, like the server counts the movements it holds.
    private func withLedgerCount(_ category: CategoriaCatalogo) -> CategoriaCatalogo {
        CategoriaCatalogo(
            id: category.id, nombre: category.nombre, bucket: category.bucket, icono: category.icono,
            transaccionesCount: ledger.count(categoryId: category.id), esInterna: category.esInterna,
            patrones: category.patrones
        )
    }

    /// An empty name or one that exists in the bucket is refused like the server does.
    func crearCategoria(_ new: NuevaCategoria) async throws -> CategoriaCatalogo {
        withLedgerCount(try catalogStore.create(new))
    }

    func actualizarCategoria(id: String, cambios: CategoriaCambios) async throws -> CategoriaCatalogo {
        let updated = try catalogStore.update(id: id, cambios)
        if let bucket = cambios.bucket { ledger.rebucket(categoryId: id, to: bucket) }
        return withLedgerCount(updated)
    }

    /// Its movements go to the «Desconocido» of the same bucket, like the server.
    func eliminarCategoria(id: String) async throws {
        let fallback = try catalogStore.delete(id: id)
        ledger.reassign(from: id, to: fallback)
    }

    func crearPatron(categoriaId: String, patron: String, matchType: MatchType) async throws -> PatronCategoria {
        try catalogStore.addPattern(categoryId: categoriaId, text: patron, type: matchType)
    }

    func actualizarPatron(id: String, cambios: PatronCambios) async throws -> PatronCategoria {
        try catalogStore.updatePattern(id: id, cambios)
    }

    func eliminarPatron(id: String) async throws {
        try catalogStore.deletePattern(id: id)
    }

    /// With edits, the answer reports how many the stub received as `totalTransacciones`, so a
    /// UI test can assert the exact count; an edit that names a duplicate row or a category
    /// outside the catalog is refused like the real server does (400, nothing saved).
    func commitIngesta(file: CartolaFile, password: String?, edits: [CartolaEdit]) async throws -> CartolaCommitResult {
        try checkPassword(file: file, password: password)
        if edits.isEmpty { return CartolaCommitResult(ingestaId: "stub-ingesta", totalTransacciones: 37, duplicadosOmitidos: 5) }
        for edit in edits {
            let row = Self.rows.first { $0.rowIndex == edit.rowIndex }
            guard let row, !row.esDuplicado, catalogStore.category(id: edit.categoriaId) != nil else {
                throw IngestaError.rejected(message: "Ediciones inválidas")
            }
        }
        return CartolaCommitResult(ingestaId: "stub-ingesta", totalTransacciones: edits.count, duplicadosOmitidos: 2)
    }

    private func checkPassword(file: CartolaFile, password: String?) throws {
        guard file.filename.contains("protegida") else { return }
        guard let password, !password.isEmpty else { throw IngestaError.passwordRequired }
        guard password == Self.pdfPassword else { throw IngestaError.passwordIncorrect }
    }

    /// The stub never has a reading: the Inicio shows the month without it, as when the call fails.
    func lectura(periodo: Periodo?) async throws -> LecturaMes {
        throw APIError.badStatus(404)
    }

    func resumen(periodo: Periodo?) async throws -> ResumenMes {
        let periodo = periodo ?? Periodo("2026-09")!
        switch periodo.apiValue {
        case "2026-07":
            return ResumenMes(
                periodo: periodo, sinIngreso: true, totalIngreso: 0, estadoGlobal: nil,
                buckets: [
                    BucketResumen(bucket: .necesidades, total: 0, porcentajeBp: nil, metaBp: 5000, estado: nil),
                    BucketResumen(bucket: .deseos, total: 0, porcentajeBp: nil, metaBp: 3000, estado: nil),
                    BucketResumen(bucket: .ahorro, total: 0, porcentajeBp: nil, metaBp: 2000, estado: nil),
                ],
                estadoMes: nil, fuenteIngreso: .detectado
            )
        default:
            let totals = Bucket.allCases.map { ledger.total($0) }
            let metas = [5000, 3000, 2000]
            return ResumenMes(
                periodo: periodo, sinIngreso: false, totalIngreso: StubLedger.income, estadoGlobal: .amarillo,
                buckets: zip(Bucket.allCases, zip(totals, metas)).map { bucket, figures in
                    BucketResumen(
                        bucket: bucket, total: figures.0, porcentajeBp: figures.0 * 10_000 / StubLedger.income,
                        metaBp: figures.1, estado: bucket == .ahorro ? nil : .amarillo
                    )
                },
                estadoMes: .amarillo, fuenteIngreso: .detectado
            )
        }
    }
}

/// The stub's `cartolas` consent: accepting or revoking it lasts for the rest of the launch.
final class StubConsent: @unchecked Sendable {
    private let lock = NSLock()
    private var accepted: Bool

    init(inForce: Bool) { accepted = inForce }

    var inForce: Bool { lock.withLock { accepted } }
    func accept() { lock.withLock { accepted = true } }
    func revoke() { lock.withLock { accepted = false } }
}
