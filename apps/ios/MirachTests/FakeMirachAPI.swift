import Foundation
@testable import Mirach

/// Programmable `MirachAPI` for view model and session tests. Records sign-in calls.
final class FakeMirachAPI: MirachAPI, @unchecked Sendable {
    struct PasswordSignInCall: Equatable {
        let email: String
        let password: String
    }

    struct SignInCall: Equatable {
        let identityToken: String
        let nonce: String
        let nombre: String?
        let authorizationCode: String?
    }

    /// What an upload call received: the file, the password and (commit only) the edits.
    struct UploadCall: Equatable {
        let file: CartolaFile
        let password: String?
        let edits: [CartolaEdit]?
    }

    struct DetalleCall: Equatable {
        let bucket: Bucket
        let periodo: Periodo
    }

    struct ReclasificarCall: Equatable {
        let transaccionId: String
        let categoriaId: String
        var aplicarAParecidos: Periodo? = nil
    }

    struct IgnorarCall: Equatable {
        let transaccionId: String
        let ignorado: Bool
    }

    struct TraspasoParCall: Equatable {
        let cargoId: String
        let abonoId: String
    }

    struct ParecidosCall: Equatable {
        let transaccionId: String
        let categoriaId: String
        let periodo: Periodo
    }

    struct VistaPreviaCall: Equatable {
        let categoriaId: String
        let patron: String
    }

    struct ActualizarCategoriaCall: Equatable {
        let id: String
        let cambios: CategoriaCambios
    }

    struct CrearPatronCall: Equatable {
        let categoriaId: String
        let patron: String
        let matchType: MatchType
        var moverDelPeriodo: Periodo? = nil
    }

    struct ActualizarPatronCall: Equatable {
        let id: String
        let cambios: PatronCambios
    }

    private let lock = NSLock()
    private var _signInCalls: [SignInCall] = []
    private var _googleSignInCalls: [String] = []
    private var _passwordSignInCalls: [PasswordSignInCall] = []
    private var passwordSignInGate: Gate?
    private var _anonymousSignInCalls = 0
    private var _linkAppleCalls: [SignInCall] = []
    private var _linkGoogleCalls: [String] = []
    private var _mergeCalls: [String] = []
    private var mergeResult: Result<Void, any Error> = .success(())
    private var mergeGate: Gate?
    private var anonymousSignInResult: Result<Session, any Error> = .success(
        Session(token: "tok-anon", userId: "u-anon", expiresAt: Date(timeIntervalSince1970: 1_800_000_000), isAnonymous: true)
    )
    private var linkAppleResult: Result<Session, any Error> = .success(
        Session(token: "tok-linked", userId: "u-anon", expiresAt: Date(timeIntervalSince1970: 1_800_000_000))
    )
    private var linkGoogleResult: Result<Session, any Error> = .success(
        Session(token: "tok-linked", userId: "u-anon", expiresAt: Date(timeIntervalSince1970: 1_800_000_000))
    )
    private var _currentUserCalls = 0
    private var _capabilitiesCalls = 0

    private let versionResult: Result<VersionInfo, any Error>
    private var capabilitiesResult: Result<AuthCapabilities, any Error>
    private let signInResult: Result<Session, any Error>
    private let googleSignInResult: Result<Session, any Error>
    private let passwordSignInResult: Result<Session, any Error>
    private var currentUserResult: Result<CurrentUser, any Error>
    private var resumenResult: Result<ResumenMes, any Error>
    private var lecturaResult: Result<LecturaMes, any Error> = .failure(APIError.badStatus(503))
    private var _lecturaCalls: [Periodo?] = []
    private var periodosResult: Result<[Periodo], any Error>
    private var ingresoDeclaradoResult: Result<Int?, any Error> = .success(nil)
    private var _ingresoDeclaradoCalls = 0
    private var _guardarConIngresoCalls: [GuardarConIngresoCall] = []
    private var _resumenCalls: [Periodo?] = []
    private var _periodosCalls = 0
    private var previewResults: [Result<CartolaPreview, any Error>] = [.success(SampleData.preview)]
    private var commitResults: [Result<CartolaCommitResult, any Error>] = [.success(SampleData.commit)]
    private var categoriasResults: [Result<CatalogoCategorias, any Error>] = [.success(SampleData.catalog)]
    private var _categoriasCalls = 0
    private var crearResults: [Result<CategoriaCatalogo, any Error>] = [
        .success(CategoriaCatalogo(id: "cat-new", nombre: "Nueva", bucket: .deseos))
    ]
    private var _crearCalls: [NuevaCategoria] = []
    private var _previewGate: Gate?
    private var _categoriasGate: Gate?
    private var _crearGate: Gate?
    private var updateNombreResults: [Result<CurrentUser, any Error>] = [
        .success(CurrentUser(userId: "u-1", nombre: "Nuevo", email: "ana@example.com"))
    ]
    private var _updateNombreCalls: [String] = []
    private var logoutResult: Result<Void, any Error> = .success(())
    private var _logoutCalls = 0
    private var logoutEverywhereResult: Result<Void, any Error> = .success(())
    private var _logoutEverywhereCalls = 0
    private var _logoutDelay: Duration?
    private var _onLogout: (@Sendable () -> Void)?
    private var deleteResult: Result<Void, any Error> = .success(())
    private var _deleteCalls: [String] = []
    private var _deleteGate: Gate?
    private var exportResult: Result<Data, any Error> = .success(Data())
    private var _exportCalls = 0
    private var _exportGate: Gate?
    private var _updateGate: Gate?
    private var detalleResults: [Result<BucketDetalle, any Error>] = [.success(SampleData.deseosDetalle)]
    private var detalleByBucket: [Bucket: [Result<BucketDetalle, any Error>]] = [:]
    private var _detalleCalls: [DetalleCall] = []
    private var _detalleGate: Gate?
    private var reclasificarResults: [Result<Reclasificacion, any Error>] = [
        .success(Reclasificacion(categoriaId: "cat-rest", categoriaNombre: "Restaurantes", bucket: .deseos))
    ]
    private var _reclasificarCalls: [ReclasificarCall] = []
    private var _reclasificarGate: Gate?
    private var ignorarResults: [Result<Bool, any Error>] = []
    private var traspasosResults: [Result<TraspasosSugeridos, any Error>] = [
        .success(TraspasosSugeridos(periodo: Periodo("2026-09")!, sugerencias: []))
    ]
    private var _traspasosCalls: [Periodo?] = []
    private var confirmarTraspasoResults: [Result<String, any Error>] = []
    private var deshacerTraspasoResults: [Result<Void, any Error>] = []
    private var descartarTraspasoResults: [Result<Void, any Error>] = []
    private var _confirmarTraspasoCalls: [TraspasoParCall] = []
    private var _deshacerTraspasoCalls: [String] = []
    private var _descartarTraspasoCalls: [TraspasoParCall] = []
    private var _traspasoGate: Gate?
    private var registrarResults: [Result<String, any Error>] = []
    private var _registrarCalls: [MovimientoManualNuevo] = []
    private var _registrarGate: Gate?
    private var eliminarMovimientoResults: [Result<Void, any Error>] = []
    private var _eliminarMovimientoCalls: [String] = []
    private var _eliminarMovimientoGate: Gate?
    private var _ignorarCalls: [IgnorarCall] = []
    private var ingresosResults: [Result<IngresosMes, any Error>] = [.success(SampleData.ingresosSeptiembre)]
    private var _ingresosCalls: [Periodo] = []
    private var _ingresosGate: Gate?
    private var ingestasResults: [Result<[CartolaSubida], any Error>] = [.success(SampleData.cartolas)]
    private var _ingestasCalls = 0
    private var _ingestasGate: Gate?
    private var eliminarResults: [Result<Void, any Error>] = [.success(())]
    private var cartolaDetalleResults: [Result<CartolaDetalle, any Error>] = [.success(SampleData.cartolaDetalle)]
    private var _cartolaDetalleCalls: [String] = []
    private var _eliminarCalls: [String] = []
    private var _eliminarGate: Gate?
    private var actualizarCategoriaResults: [Result<CategoriaCatalogo, any Error>] = [
        .success(CategoriaCatalogo(id: "cat-edit", nombre: "Editada", bucket: .deseos))
    ]
    private var _actualizarCategoriaCalls: [ActualizarCategoriaCall] = []
    private var eliminarCategoriaResults: [Result<Void, any Error>] = [.success(())]
    private var _eliminarCategoriaCalls: [String] = []
    private var crearPatronResults: [Result<PatronCategoria, any Error>] = [
        .success(PatronCategoria(id: "pat-new", patron: "x", matchType: .contains))
    ]
    private var _crearPatronCalls: [CrearPatronCall] = []
    private var _crearPatronMovidos = 0
    private var vistaPreviaResults: [Result<VistaPreviaPatron, any Error>] = [
        .success(VistaPreviaPatron(periodo: Periodo("2026-09")!, patron: "x", total: 0, coincidencias: [], existente: nil))
    ]
    private var _vistaPreviaCalls: [VistaPreviaCall] = []
    private var parecidosResults: [Result<Parecidos, any Error>] = [.success(.ninguno)]
    private var _parecidosCalls: [ParecidosCall] = []
    private var actualizarPatronResults: [Result<PatronCategoria, any Error>] = [
        .success(PatronCategoria(id: "pat-edit", patron: "x", matchType: .contains))
    ]
    private var _actualizarPatronCalls: [ActualizarPatronCall] = []
    private var eliminarPatronResults: [Result<Void, any Error>] = [.success(())]
    private var _eliminarPatronCalls: [String] = []
    private var _catalogWriteGate: Gate?
    private var _previewCalls: [UploadCall] = []
    private var _commitCalls: [UploadCall] = []
    private var consentimientosResults: [Result<Consentimientos, any Error>] = [
        .success(Consentimientos(cartolasVigente: true)),
    ]
    private var _consentimientosCalls = 0
    private var aceptarResults: [Result<Void, any Error>] = [.success(())]
    private var _aceptarCalls = 0
    private var _aceptarGate: Gate?
    private var revocarResults: [Result<Void, any Error>] = [.success(())]
    private var _revocarCalls = 0
    private var _revocarGate: Gate?
    private var perfilPresupuestoResults: [Result<PerfilPresupuesto, any Error>] = [.success(.predefinido(.p50_30_20))]
    private var _perfilPresupuestoCalls = 0
    private var guardarPerfilPresupuestoResults: [Result<PerfilPresupuesto, any Error>] = []
    private var _guardarPerfilPresupuestoCalls: [PerfilPredefinido] = []
    private var _perfilPresupuestoGate: Gate?
    private var presupuestoActualResults: [Result<PresupuestoActual, any Error>] = []
    private var guardarAjusteResults: [Result<PresupuestoActual, any Error>] = []
    private var _guardarAjusteCalls: [AjusteCall] = []
    private var _guardarAjusteBase: [PresupuestoActual] = []
    private var planResults: [Result<PlanCuenta, any Error>] = [.success(FakeMirachAPI.planLanzamiento)]
    private var _planCalls = 0

    init(
        versionResult: Result<VersionInfo, any Error> = .success(VersionInfo(version: "0", commit: "0")),
        capabilitiesResult: Result<AuthCapabilities, any Error> = .success(AuthCapabilities(appleLoginEnabled: true)),
        signInResult: Result<Session, any Error> = .success(
            Session(token: "tok", userId: "u-1", expiresAt: Date(timeIntervalSince1970: 1_800_000_000))
        ),
        passwordSignInResult: Result<Session, any Error> = .success(
            Session(token: "tok-pw", userId: "u-1", expiresAt: Date(timeIntervalSince1970: 1_800_000_000))
        ),
        googleSignInResult: Result<Session, any Error> = .success(
            Session(token: "tok", userId: "u-1", expiresAt: Date(timeIntervalSince1970: 1_800_000_000))
        ),
        currentUserResult: Result<CurrentUser, any Error> = .success(CurrentUser(userId: "u-1", nombre: "Ana")),
        resumenResult: Result<ResumenMes, any Error> = .success(SampleData.septiembre),
        periodosResult: Result<[Periodo], any Error> = .success([])
    ) {
        self.resumenResult = resumenResult
        self.periodosResult = periodosResult
        self.versionResult = versionResult
        self.capabilitiesResult = capabilitiesResult
        self.signInResult = signInResult
        self.passwordSignInResult = passwordSignInResult
        self.googleSignInResult = googleSignInResult
        self.currentUserResult = currentUserResult
    }

    var signInCalls: [SignInCall] { lock.withLock { _signInCalls } }
    /// The ID tokens sent to `signInWithGoogle`, in order.
    var googleSignInCalls: [String] { lock.withLock { _googleSignInCalls } }
    var passwordSignInCalls: [PasswordSignInCall] { lock.withLock { _passwordSignInCalls } }

    /// Holds `signInWithPassword` until the test opens the gate, to observe the in-flight state.
    func holdPasswordSignIn(with gate: Gate) {
        lock.withLock { passwordSignInGate = gate }
    }
    var currentUserCalls: Int { lock.withLock { _currentUserCalls } }
    var anonymousSignInCalls: Int { lock.withLock { _anonymousSignInCalls } }
    var linkAppleCalls: [SignInCall] { lock.withLock { _linkAppleCalls } }
    var linkGoogleCalls: [String] { lock.withLock { _linkGoogleCalls } }
    /// The origin tokens the merge route received.
    var mergeCalls: [String] { lock.withLock { _mergeCalls } }
    func setMergeResult(_ result: Result<Void, any Error>) { lock.withLock { mergeResult = result } }
    /// Holds the merge call until the gate opens, to test a second tap while one request is out.
    func setMergeGate(_ gate: Gate?) { lock.withLock { mergeGate = gate } }

    func setAnonymousSignInResult(_ result: Result<Session, any Error>) { lock.withLock { anonymousSignInResult = result } }
    func setLinkAppleResult(_ result: Result<Session, any Error>) { lock.withLock { linkAppleResult = result } }
    func setLinkGoogleResult(_ result: Result<Session, any Error>) { lock.withLock { linkGoogleResult = result } }
    var capabilitiesCalls: Int { lock.withLock { _capabilitiesCalls } }

    func setCapabilitiesResult(_ result: Result<AuthCapabilities, any Error>) {
        lock.withLock { capabilitiesResult = result }
    }

    /// Lets a test change what the next `currentUser()` returns (e.g. retry after a network failure).
    func setCurrentUserResult(_ result: Result<CurrentUser, any Error>) {
        lock.withLock { currentUserResult = result }
    }

    /// The periods each `resumen(periodo:)` call asked for, in order (`nil` = API default).
    var resumenCalls: [Periodo?] { lock.withLock { _resumenCalls } }

    /// The periods each `lectura(periodo:)` call asked for, in order (`nil` = API default).
    var lecturaCalls: [Periodo?] { lock.withLock { _lecturaCalls } }

    func setLecturaResult(_ result: Result<LecturaMes, any Error>) {
        lock.withLock { lecturaResult = result }
    }

    func setResumenResult(_ result: Result<ResumenMes, any Error>) {
        lock.withLock { resumenResult = result }
    }

    func setPeriodosResult(_ result: Result<[Periodo], any Error>) {
        lock.withLock { periodosResult = result }
    }

    func setIngresoDeclaradoResult(_ result: Result<Int?, any Error>) {
        lock.withLock { ingresoDeclaradoResult = result }
    }

    var previewCalls: [UploadCall] { lock.withLock { _previewCalls } }
    var commitCalls: [UploadCall] { lock.withLock { _commitCalls } }

    /// Answers for the next preview calls, in order; the last one repeats once the rest are used.
    func setPreviewResults(_ results: [Result<CartolaPreview, any Error>]) {
        lock.withLock { previewResults = results }
    }

    /// Answers for the next `categorias()` calls, in order; the last one repeats.
    func setCategoriasResults(_ results: [Result<CatalogoCategorias, any Error>]) {
        lock.withLock { categoriasResults = results }
    }

    func setCrearCategoriaResults(_ results: [Result<CategoriaCatalogo, any Error>]) {
        lock.withLock { crearResults = results }
    }

    var crearCategoriaCalls: [NuevaCategoria] { lock.withLock { _crearCalls } }

    var categoriasCalls: Int { lock.withLock { _categoriasCalls } }

    func setCommitResults(_ results: [Result<CartolaCommitResult, any Error>]) {
        lock.withLock { commitResults = results }
    }

    /// When set, `previewIngesta` waits at the gate before answering.
    var previewGate: Gate? {
        get { lock.withLock { _previewGate } }
        set { lock.withLock { _previewGate = newValue } }
    }

    func previewIngesta(file: CartolaFile, password: String?) async throws -> CartolaPreview {
        await previewGate?.wait()
        let result = lock.withLock {
            _previewCalls.append(UploadCall(file: file, password: password, edits: nil))
            return previewResults.count > 1 ? previewResults.removeFirst() : previewResults[0]
        }
        return try result.get()
    }

    /// When set, `categorias()` waits at the gate before answering.
    var categoriasGate: Gate? {
        get { lock.withLock { _categoriasGate } }
        set { lock.withLock { _categoriasGate = newValue } }
    }

    func categorias() async throws -> CatalogoCategorias {
        // The answer is fixed when the request is sent, like a server would: a gated (slow) request
        // keeps the answer of its own moment.
        let result = lock.withLock {
            _categoriasCalls += 1
            return categoriasResults.count > 1 ? categoriasResults.removeFirst() : categoriasResults[0]
        }
        await categoriasGate?.wait()
        return try result.get()
    }

    /// When set, `crearCategoria` waits at the gate before answering.
    var crearGate: Gate? {
        get { lock.withLock { _crearGate } }
        set { lock.withLock { _crearGate = newValue } }
    }

    func crearCategoria(_ new: NuevaCategoria) async throws -> CategoriaCatalogo {
        await crearGate?.wait()
        let result = lock.withLock {
            _crearCalls.append(new)
            return crearResults.count > 1 ? crearResults.removeFirst() : crearResults[0]
        }
        return try result.get()
    }

    // MARK: catalog writes (Categorías, Detalle de categoría)

    func setActualizarCategoriaResults(_ results: [Result<CategoriaCatalogo, any Error>]) {
        lock.withLock { actualizarCategoriaResults = results }
    }

    func setEliminarCategoriaResults(_ results: [Result<Void, any Error>]) {
        lock.withLock { eliminarCategoriaResults = results }
    }

    func setCrearPatronResults(_ results: [Result<PatronCategoria, any Error>]) {
        lock.withLock { crearPatronResults = results }
    }

    func setActualizarPatronResults(_ results: [Result<PatronCategoria, any Error>]) {
        lock.withLock { actualizarPatronResults = results }
    }

    func setEliminarPatronResults(_ results: [Result<Void, any Error>]) {
        lock.withLock { eliminarPatronResults = results }
    }

    var actualizarCategoriaCalls: [ActualizarCategoriaCall] { lock.withLock { _actualizarCategoriaCalls } }
    var eliminarCategoriaCalls: [String] { lock.withLock { _eliminarCategoriaCalls } }
    var crearPatronCalls: [CrearPatronCall] { lock.withLock { _crearPatronCalls } }
    var actualizarPatronCalls: [ActualizarPatronCall] { lock.withLock { _actualizarPatronCalls } }
    var eliminarPatronCalls: [String] { lock.withLock { _eliminarPatronCalls } }

    /// When set, every catalog write (category or pattern) waits at the gate before answering.
    var catalogWriteGate: Gate? {
        get { lock.withLock { _catalogWriteGate } }
        set { lock.withLock { _catalogWriteGate = newValue } }
    }

    func actualizarCategoria(id: String, cambios: CategoriaCambios) async throws -> CategoriaCatalogo {
        let (result, gate) = lock.withLock {
            _actualizarCategoriaCalls.append(ActualizarCategoriaCall(id: id, cambios: cambios))
            return (
                actualizarCategoriaResults.count > 1 ? actualizarCategoriaResults.removeFirst() : actualizarCategoriaResults[0],
                _catalogWriteGate
            )
        }
        await gate?.wait()
        return try result.get()
    }

    func eliminarCategoria(id: String) async throws {
        let (result, gate) = lock.withLock {
            _eliminarCategoriaCalls.append(id)
            return (
                eliminarCategoriaResults.count > 1 ? eliminarCategoriaResults.removeFirst() : eliminarCategoriaResults[0],
                _catalogWriteGate
            )
        }
        await gate?.wait()
        try result.get()
    }

    /// `movidos` of every `crearPatron(categoriaId:patron:moverDelPeriodo:)` that succeeds.
    func setCrearPatronMovidos(_ movidos: Int) { lock.withLock { _crearPatronMovidos = movidos } }

    func crearPatron(categoriaId: String, patron: String, moverDelPeriodo: Periodo?) async throws -> PatronCreado {
        let (result, gate, movidos) = lock.withLock {
            _crearPatronCalls.append(CrearPatronCall(
                categoriaId: categoriaId, patron: patron, matchType: .contains, moverDelPeriodo: moverDelPeriodo
            ))
            return (
                crearPatronResults.count > 1 ? crearPatronResults.removeFirst() : crearPatronResults[0],
                _catalogWriteGate, _crearPatronMovidos
            )
        }
        await gate?.wait()
        return PatronCreado(patron: try result.get(), movidos: movidos)
    }

    /// Answers for the next `vistaPreviaPatron` calls, in order; the last one repeats.
    func setVistaPreviaResults(_ results: [Result<VistaPreviaPatron, any Error>]) {
        lock.withLock { vistaPreviaResults = results }
    }

    var vistaPreviaCalls: [VistaPreviaCall] { lock.withLock { _vistaPreviaCalls } }

    func vistaPreviaPatron(categoriaId: String, patron: String) async throws -> VistaPreviaPatron {
        let result = lock.withLock {
            _vistaPreviaCalls.append(VistaPreviaCall(categoriaId: categoriaId, patron: patron))
            return vistaPreviaResults.count > 1 ? vistaPreviaResults.removeFirst() : vistaPreviaResults[0]
        }
        return try result.get()
    }

    func crearPatron(categoriaId: String, patron: String, matchType: MatchType) async throws -> PatronCategoria {
        let (result, gate) = lock.withLock {
            _crearPatronCalls.append(CrearPatronCall(categoriaId: categoriaId, patron: patron, matchType: matchType))
            return (crearPatronResults.count > 1 ? crearPatronResults.removeFirst() : crearPatronResults[0], _catalogWriteGate)
        }
        await gate?.wait()
        return try result.get()
    }

    func actualizarPatron(id: String, cambios: PatronCambios) async throws -> PatronCategoria {
        let (result, gate) = lock.withLock {
            _actualizarPatronCalls.append(ActualizarPatronCall(id: id, cambios: cambios))
            return (
                actualizarPatronResults.count > 1 ? actualizarPatronResults.removeFirst() : actualizarPatronResults[0],
                _catalogWriteGate
            )
        }
        await gate?.wait()
        return try result.get()
    }

    func eliminarPatron(id: String) async throws {
        let (result, gate) = lock.withLock {
            _eliminarPatronCalls.append(id)
            return (
                eliminarPatronResults.count > 1 ? eliminarPatronResults.removeFirst() : eliminarPatronResults[0],
                _catalogWriteGate
            )
        }
        await gate?.wait()
        try result.get()
    }

    // MARK: detalle de bucket

    /// Answers for the next `bucketDetalle` calls, in order; the last one repeats.
    func setDetalleResults(_ results: [Result<BucketDetalle, any Error>]) {
        lock.withLock { detalleResults = results }
    }

    /// Answers for one bucket's next detail calls, in order; the last one repeats. A bucket without
    /// its own answers uses `setDetalleResults`. For the three requests of the Movimientos tab,
    /// which arrive in no fixed order.
    func setDetalleResults(_ results: [Result<BucketDetalle, any Error>], for bucket: Bucket) {
        lock.withLock { detalleByBucket[bucket] = results }
    }

    var detalleCalls: [DetalleCall] { lock.withLock { _detalleCalls } }

    /// When set, `bucketDetalle` waits at the gate before answering.
    var detalleGate: Gate? {
        get { lock.withLock { _detalleGate } }
        set { lock.withLock { _detalleGate = newValue } }
    }

    func bucketDetalle(bucket: Bucket, periodo: Periodo) async throws -> BucketDetalle {
        // The answer is fixed when the request arrives; the gate only delays delivering it.
        let (result, gate) = lock.withLock {
            _detalleCalls.append(DetalleCall(bucket: bucket, periodo: periodo))
            if var own = detalleByBucket[bucket], !own.isEmpty {
                let next = own.count > 1 ? own.removeFirst() : own[0]
                detalleByBucket[bucket] = own
                return (next, _detalleGate)
            }
            return (detalleResults.count > 1 ? detalleResults.removeFirst() : detalleResults[0], _detalleGate)
        }
        await gate?.wait()
        return try result.get()
    }

    // MARK: ingresos del mes

    /// Answers for the next `ingresosMes` calls, in order; the last one repeats.
    func setIngresosResults(_ results: [Result<IngresosMes, any Error>]) {
        lock.withLock { ingresosResults = results }
    }

    var ingresosCalls: [Periodo] { lock.withLock { _ingresosCalls } }

    /// When set, `ingresosMes` waits at the gate before answering.
    var ingresosGate: Gate? {
        get { lock.withLock { _ingresosGate } }
        set { lock.withLock { _ingresosGate = newValue } }
    }

    func ingresosMes(periodo: Periodo) async throws -> IngresosMes {
        // The answer is fixed when the request arrives; the gate only delays delivering it.
        let (result, gate) = lock.withLock {
            _ingresosCalls.append(periodo)
            return (ingresosResults.count > 1 ? ingresosResults.removeFirst() : ingresosResults[0], _ingresosGate)
        }
        await gate?.wait()
        return try result.get()
    }

    // MARK: ingreso mensual and inicio del mes (screens 48 and 51)

    enum AjusteCall: Equatable {
        case ingreso(Int)
        case diaCorte(Int)
    }

    /// Answers for the next `presupuestoActual()` calls, in order; the last one repeats.
    func setPresupuestoActualResults(_ results: [Result<PresupuestoActual, any Error>]) {
        lock.withLock { presupuestoActualResults = results }
    }

    /// Answers for the next income or day saves, in order; the last one repeats.
    func setGuardarAjusteResults(_ results: [Result<PresupuestoActual, any Error>]) {
        lock.withLock { guardarAjusteResults = results }
    }

    var guardarAjusteCalls: [AjusteCall] { lock.withLock { _guardarAjusteCalls } }
    /// The saved budget each save travelled with.
    var guardarAjusteBase: [PresupuestoActual] { lock.withLock { _guardarAjusteBase } }

    func presupuestoActual() async throws -> PresupuestoActual {
        try lock.withLock {
            presupuestoActualResults.count > 1 ? presupuestoActualResults.removeFirst() : presupuestoActualResults[0]
        }.get()
    }

    func guardarIngresoDeclarado(_ ingreso: Int, sobre actual: PresupuestoActual) async throws -> PresupuestoActual {
        try await guardarAjuste(.ingreso(ingreso), actual)
    }

    func guardarDiaCorte(_ dia: Int, sobre actual: PresupuestoActual) async throws -> PresupuestoActual {
        try await guardarAjuste(.diaCorte(dia), actual)
    }

    private func guardarAjuste(_ call: AjusteCall, _ actual: PresupuestoActual) async throws -> PresupuestoActual {
        let (result, gate) = lock.withLock {
            _guardarAjusteCalls.append(call)
            _guardarAjusteBase.append(actual)
            let next: Result<PresupuestoActual, any Error> = guardarAjusteResults.count > 1
                ? guardarAjusteResults.removeFirst()
                : guardarAjusteResults.first ?? .success(actual)
            return (next, _perfilPresupuestoGate)
        }
        await gate?.wait()
        return try result.get()
    }

    // MARK: perfil de presupuesto

    /// Answers for the next `perfilPresupuesto()` calls, in order; the last one repeats.
    func setPerfilPresupuestoResults(_ results: [Result<PerfilPresupuesto, any Error>]) {
        lock.withLock { perfilPresupuestoResults = results }
    }

    /// Answers for the next `guardarPerfilPresupuesto` calls, in order; the last one repeats.
    /// Without any, a save answers with the profile it was given.
    func setGuardarPerfilPresupuestoResults(_ results: [Result<PerfilPresupuesto, any Error>]) {
        lock.withLock { guardarPerfilPresupuestoResults = results }
    }

    var perfilPresupuestoCalls: Int { lock.withLock { _perfilPresupuestoCalls } }
    var guardarPerfilPresupuestoCalls: [PerfilPredefinido] { lock.withLock { _guardarPerfilPresupuestoCalls } }

    /// When set, `guardarPerfilPresupuesto` waits at the gate before answering.
    var perfilPresupuestoGate: Gate? {
        get { lock.withLock { _perfilPresupuestoGate } }
        set { lock.withLock { _perfilPresupuestoGate = newValue } }
    }

    func perfilPresupuesto() async throws -> PerfilPresupuesto {
        try lock.withLock {
            _perfilPresupuestoCalls += 1
            return perfilPresupuestoResults.count > 1 ? perfilPresupuestoResults.removeFirst() : perfilPresupuestoResults[0]
        }.get()
    }

    func guardarPerfilPresupuesto(_ perfil: PerfilPredefinido) async throws -> PerfilPresupuesto {
        let (result, gate) = lock.withLock {
            _guardarPerfilPresupuestoCalls.append(perfil)
            let next: Result<PerfilPresupuesto, any Error> = guardarPerfilPresupuestoResults.count > 1
                ? guardarPerfilPresupuestoResults.removeFirst()
                : guardarPerfilPresupuestoResults.first ?? .success(.predefinido(perfil))
            return (next, _perfilPresupuestoGate)
        }
        await gate?.wait()
        return try result.get()
    }

    struct GuardarConIngresoCall: Equatable {
        let perfil: PerfilPredefinido
        let ingresoDeclarado: Int
    }

    var ingresoDeclaradoCalls: Int { lock.withLock { _ingresoDeclaradoCalls } }
    var guardarConIngresoCalls: [GuardarConIngresoCall] { lock.withLock { _guardarConIngresoCalls } }

    func ingresoDeclarado() async throws -> Int? {
        try lock.withLock { _ingresoDeclaradoCalls += 1; return ingresoDeclaradoResult }.get()
    }

    /// Shares the scripted results and the gate of the save without an income.
    func guardarPerfilPresupuesto(
        _ perfil: PerfilPredefinido, ingresoDeclarado: Int
    ) async throws -> PerfilPresupuesto {
        let (result, gate) = lock.withLock {
            _guardarConIngresoCalls.append(.init(perfil: perfil, ingresoDeclarado: ingresoDeclarado))
            let next: Result<PerfilPresupuesto, any Error> = guardarPerfilPresupuestoResults.count > 1
                ? guardarPerfilPresupuestoResults.removeFirst()
                : guardarPerfilPresupuestoResults.first ?? .success(.predefinido(perfil))
            return (next, _perfilPresupuestoGate)
        }
        await gate?.wait()
        return try result.get()
    }

    // MARK: plan

    /// Plus for everyone, as while billing is not turned on.
    static let planLanzamiento = PlanCuenta(
        esPlus: true, origen: .lanzamiento, venceEn: nil, renueva: false, producto: nil, tienda: nil,
        prueba: nil, fundador: nil
    )

    /// Answers for the next `plan()` calls, in order; the last one repeats.
    func setPlanResults(_ results: [Result<PlanCuenta, any Error>]) {
        lock.withLock { planResults = results }
    }

    var planCalls: Int { lock.withLock { _planCalls } }

    func plan() async throws -> PlanCuenta {
        try lock.withLock {
            _planCalls += 1
            return planResults.count > 1 ? planResults.removeFirst() : planResults[0]
        }.get()
    }

    // MARK: cartolas subidas

    /// Answers for the next `cartolasSubidas` calls, in order; the last one repeats.
    func setIngestasResults(_ results: [Result<[CartolaSubida], any Error>]) {
        lock.withLock { ingestasResults = results }
    }

    var ingestasCalls: Int { lock.withLock { _ingestasCalls } }

    /// When set, `cartolasSubidas` waits at the gate before delivering its (already fixed) answer.
    var ingestasGate: Gate? {
        get { lock.withLock { _ingestasGate } }
        set { lock.withLock { _ingestasGate = newValue } }
    }

    func cartolasSubidas() async throws -> [CartolaSubida] {
        let (result, gate) = lock.withLock {
            _ingestasCalls += 1
            return (ingestasResults.count > 1 ? ingestasResults.removeFirst() : ingestasResults[0], _ingestasGate)
        }
        await gate?.wait()
        return try result.get()
    }

    /// Answers for the next `cartolaDetalle` calls, in order; the last one repeats.
    func setCartolaDetalleResults(_ results: [Result<CartolaDetalle, any Error>]) {
        lock.withLock { cartolaDetalleResults = results }
    }

    var cartolaDetalleCalls: [String] { lock.withLock { _cartolaDetalleCalls } }

    func cartolaDetalle(id: String) async throws -> CartolaDetalle {
        try lock.withLock {
            _cartolaDetalleCalls.append(id)
            return cartolaDetalleResults.count > 1 ? cartolaDetalleResults.removeFirst() : cartolaDetalleResults[0]
        }.get()
    }

    func setEliminarResults(_ results: [Result<Void, any Error>]) {
        lock.withLock { eliminarResults = results }
    }

    var eliminarCalls: [String] { lock.withLock { _eliminarCalls } }

    /// When set, `eliminarCartola` waits at the gate before answering.
    var eliminarGate: Gate? {
        get { lock.withLock { _eliminarGate } }
        set { lock.withLock { _eliminarGate = newValue } }
    }

    func eliminarCartola(id: String) async throws {
        let (result, gate) = lock.withLock {
            _eliminarCalls.append(id)
            return (eliminarResults.count > 1 ? eliminarResults.removeFirst() : eliminarResults[0], _eliminarGate)
        }
        await gate?.wait()
        try result.get()
    }

    func setReclasificarResults(_ results: [Result<Reclasificacion, any Error>]) {
        lock.withLock { reclasificarResults = results }
    }

    var reclasificarCalls: [ReclasificarCall] { lock.withLock { _reclasificarCalls } }

    /// When set, `reclasificar` waits at the gate before answering.
    var reclasificarGate: Gate? {
        get { lock.withLock { _reclasificarGate } }
        set { lock.withLock { _reclasificarGate = newValue } }
    }

    func reclasificar(transaccionId: String, categoriaId: String) async throws -> Reclasificacion {
        try await reclasificar(transaccionId: transaccionId, categoriaId: categoriaId, aplicarAParecidos: nil)
    }

    /// Answers for the next `marcarIgnorado` calls, in order; the last one repeats. By default the
    /// call answers the value it was sent, like the server.
    func setIgnorarResults(_ results: [Result<Bool, any Error>]) {
        lock.withLock { ignorarResults = results }
    }

    var ignorarCalls: [IgnorarCall] { lock.withLock { _ignorarCalls } }

    func marcarIgnorado(transaccionId: String, ignorado: Bool) async throws -> Bool {
        let result = lock.withLock { () -> Result<Bool, any Error> in
            _ignorarCalls.append(IgnorarCall(transaccionId: transaccionId, ignorado: ignorado))
            guard !ignorarResults.isEmpty else { return .success(ignorado) }
            return ignorarResults.count > 1 ? ignorarResults.removeFirst() : ignorarResults[0]
        }
        return try result.get()
    }

    // MARK: manual movements (MOV-02, MOV-09)

    /// Answers for the next `registrarMovimiento` calls, in order; the last one repeats. By default
    /// the call answers the id `m-new`.
    func setRegistrarResults(_ results: [Result<String, any Error>]) {
        lock.withLock { registrarResults = results }
    }

    var registrarCalls: [MovimientoManualNuevo] { lock.withLock { _registrarCalls } }

    /// When set, `registrarMovimiento` waits at the gate before answering.
    var registrarGate: Gate? {
        get { lock.withLock { _registrarGate } }
        set { lock.withLock { _registrarGate = newValue } }
    }

    func registrarMovimiento(_ nuevo: MovimientoManualNuevo) async throws -> String {
        let gate = lock.withLock { _registrarGate }
        let result = lock.withLock { () -> Result<String, any Error> in
            _registrarCalls.append(nuevo)
            guard !registrarResults.isEmpty else { return .success("m-new") }
            return registrarResults.count > 1 ? registrarResults.removeFirst() : registrarResults[0]
        }
        await gate?.wait()
        return try result.get()
    }

    /// Answers for the next `eliminarMovimiento` calls, in order; the last one repeats. Succeeds by default.
    func setEliminarMovimientoResults(_ results: [Result<Void, any Error>]) {
        lock.withLock { eliminarMovimientoResults = results }
    }

    var eliminarMovimientoCalls: [String] { lock.withLock { _eliminarMovimientoCalls } }

    /// When set, `eliminarMovimiento` waits at the gate before answering.
    var eliminarMovimientoGate: Gate? {
        get { lock.withLock { _eliminarMovimientoGate } }
        set { lock.withLock { _eliminarMovimientoGate = newValue } }
    }

    func eliminarMovimiento(id: String) async throws {
        let gate = lock.withLock { _eliminarMovimientoGate }
        let result = lock.withLock { () -> Result<Void, any Error> in
            _eliminarMovimientoCalls.append(id)
            guard !eliminarMovimientoResults.isEmpty else { return .success(()) }
            return eliminarMovimientoResults.count > 1 ? eliminarMovimientoResults.removeFirst() : eliminarMovimientoResults[0]
        }
        await gate?.wait()
        try result.get()
    }

    // MARK: own-account transfers (rule 4)

    /// Answers for the next `traspasosSugeridos` calls, in order; the last one repeats. No pairs by default.
    func setTraspasosResults(_ results: [Result<TraspasosSugeridos, any Error>]) {
        lock.withLock { traspasosResults = results }
    }

    /// The month each `traspasosSugeridos` call asked for (`nil`: the latest).
    var traspasosCalls: [Periodo?] { lock.withLock { _traspasosCalls } }

    func traspasosSugeridos(periodo: Periodo?) async throws -> TraspasosSugeridos {
        let result = lock.withLock { () -> Result<TraspasosSugeridos, any Error> in
            _traspasosCalls.append(periodo)
            return traspasosResults.count > 1 ? traspasosResults.removeFirst() : traspasosResults[0]
        }
        return try result.get()
    }

    /// Answers for the next `confirmarTraspaso` calls, in order; the last one repeats. Answers «tr-1» by default.
    func setConfirmarTraspasoResults(_ results: [Result<String, any Error>]) {
        lock.withLock { confirmarTraspasoResults = results }
    }

    func setDeshacerTraspasoResults(_ results: [Result<Void, any Error>]) {
        lock.withLock { deshacerTraspasoResults = results }
    }

    func setDescartarTraspasoResults(_ results: [Result<Void, any Error>]) {
        lock.withLock { descartarTraspasoResults = results }
    }

    var confirmarTraspasoCalls: [TraspasoParCall] { lock.withLock { _confirmarTraspasoCalls } }
    var deshacerTraspasoCalls: [String] { lock.withLock { _deshacerTraspasoCalls } }
    var descartarTraspasoCalls: [TraspasoParCall] { lock.withLock { _descartarTraspasoCalls } }

    /// When set, every transfer write waits at the gate before answering.
    var traspasoGate: Gate? {
        get { lock.withLock { _traspasoGate } }
        set { lock.withLock { _traspasoGate = newValue } }
    }

    func confirmarTraspaso(cargoId: String, abonoId: String) async throws -> String {
        let gate = lock.withLock { _traspasoGate }
        let result = lock.withLock { () -> Result<String, any Error> in
            _confirmarTraspasoCalls.append(TraspasoParCall(cargoId: cargoId, abonoId: abonoId))
            guard !confirmarTraspasoResults.isEmpty else { return .success("tr-1") }
            return confirmarTraspasoResults.count > 1 ? confirmarTraspasoResults.removeFirst() : confirmarTraspasoResults[0]
        }
        await gate?.wait()
        return try result.get()
    }

    func deshacerTraspaso(id: String) async throws {
        let gate = lock.withLock { _traspasoGate }
        let result = lock.withLock { () -> Result<Void, any Error> in
            _deshacerTraspasoCalls.append(id)
            guard !deshacerTraspasoResults.isEmpty else { return .success(()) }
            return deshacerTraspasoResults.count > 1 ? deshacerTraspasoResults.removeFirst() : deshacerTraspasoResults[0]
        }
        await gate?.wait()
        try result.get()
    }

    func descartarTraspaso(cargoId: String, abonoId: String) async throws {
        let gate = lock.withLock { _traspasoGate }
        let result = lock.withLock { () -> Result<Void, any Error> in
            _descartarTraspasoCalls.append(TraspasoParCall(cargoId: cargoId, abonoId: abonoId))
            guard !descartarTraspasoResults.isEmpty else { return .success(()) }
            return descartarTraspasoResults.count > 1 ? descartarTraspasoResults.removeFirst() : descartarTraspasoResults[0]
        }
        await gate?.wait()
        try result.get()
    }

    /// Answers for the next `parecidos` calls, in order; the last one repeats. Nothing to offer by default.
    func setParecidosResults(_ results: [Result<Parecidos, any Error>]) {
        lock.withLock { parecidosResults = results }
    }

    var parecidosCalls: [ParecidosCall] { lock.withLock { _parecidosCalls } }

    func parecidos(transaccionId: String, categoriaId: String, periodo: Periodo) async throws -> Parecidos {
        let result = lock.withLock {
            _parecidosCalls.append(ParecidosCall(transaccionId: transaccionId, categoriaId: categoriaId, periodo: periodo))
            return parecidosResults.count > 1 ? parecidosResults.removeFirst() : parecidosResults[0]
        }
        return try result.get()
    }

    func reclasificar(
        transaccionId: String, categoriaId: String, aplicarAParecidos: Periodo?
    ) async throws -> Reclasificacion {
        await reclasificarGate?.wait()
        let result = lock.withLock {
            _reclasificarCalls.append(ReclasificarCall(
                transaccionId: transaccionId, categoriaId: categoriaId, aplicarAParecidos: aplicarAParecidos
            ))
            return reclasificarResults.count > 1 ? reclasificarResults.removeFirst() : reclasificarResults[0]
        }
        return try result.get()
    }

    // MARK: consent (PRI-02)

    /// Answers for the next `consentimientos()` calls, in order; the last one repeats. In force by default.
    func setConsentimientosResults(_ results: [Result<Consentimientos, any Error>]) {
        lock.withLock { consentimientosResults = results }
    }

    var consentimientosCalls: Int { lock.withLock { _consentimientosCalls } }

    func consentimientos() async throws -> Consentimientos {
        let result = lock.withLock {
            _consentimientosCalls += 1
            return consentimientosResults.count > 1 ? consentimientosResults.removeFirst() : consentimientosResults[0]
        }
        return try result.get()
    }

    /// Answers for the next `aceptarConsentimientoCartolas()` calls, in order; the last one repeats.
    func setAceptarResults(_ results: [Result<Void, any Error>]) {
        lock.withLock { aceptarResults = results }
    }

    var aceptarCalls: Int { lock.withLock { _aceptarCalls } }

    /// When set, `aceptarConsentimientoCartolas` waits at the gate before delivering its answer.
    var aceptarGate: Gate? {
        get { lock.withLock { _aceptarGate } }
        set { lock.withLock { _aceptarGate = newValue } }
    }

    func aceptarConsentimientoCartolas() async throws {
        let (result, gate) = lock.withLock {
            _aceptarCalls += 1
            return (aceptarResults.count > 1 ? aceptarResults.removeFirst() : aceptarResults[0], _aceptarGate)
        }
        await gate?.wait()
        try result.get()
    }

    /// Answers for the next `revocarConsentimientoCartolas()` calls, in order; the last one repeats.
    func setRevocarResults(_ results: [Result<Void, any Error>]) {
        lock.withLock { revocarResults = results }
    }

    var revocarCalls: Int { lock.withLock { _revocarCalls } }

    /// When set, `revocarConsentimientoCartolas` waits at the gate before delivering its answer.
    var revocarGate: Gate? {
        get { lock.withLock { _revocarGate } }
        set { lock.withLock { _revocarGate = newValue } }
    }

    func revocarConsentimientoCartolas() async throws {
        let (result, gate) = lock.withLock {
            _revocarCalls += 1
            return (revocarResults.count > 1 ? revocarResults.removeFirst() : revocarResults[0], _revocarGate)
        }
        await gate?.wait()
        try result.get()
    }

    /// Every product event sent, in order.
    var eventosSent: [EventoProducto] { lock.withLock { _eventosSent } }
    private var _eventosSent: [EventoProducto] = []
    /// Every `respuesta_te_sirvio` sent, in order.
    var teSirvioSent: [RespuestaTeSirvio] {
        eventosSent.compactMap { if case .respuestaTeSirvio(let respuesta) = $0 { respuesta } else { nil } }
    }
    private var teSirvioResult: Result<Void, any Error> = .success(())

    /// Events are sent from a detached task: waits (bounded) until `count` have arrived.
    func waitForEvents(_ count: Int) async {
        for _ in 0..<200 where eventosSent.count < count {
            try? await Task.sleep(for: .milliseconds(10))
        }
    }

    /// The result every `enviarEvento` answers with.
    func setTeSirvioResult(_ result: Result<Void, any Error>) {
        lock.withLock { teSirvioResult = result }
    }

    func enviarEvento(_ evento: EventoProducto, ocurridoEn: Date) async throws {
        let result = lock.withLock {
            _eventosSent.append(evento)
            return teSirvioResult
        }
        try result.get()
    }

    func commitIngesta(file: CartolaFile, password: String?, edits: [CartolaEdit]) async throws -> CartolaCommitResult {
        let result = lock.withLock {
            _commitCalls.append(UploadCall(file: file, password: password, edits: edits))
            return commitResults.count > 1 ? commitResults.removeFirst() : commitResults[0]
        }
        return try result.get()
    }

    // MARK: perfil

    func setUpdateNombreResults(_ results: [Result<CurrentUser, any Error>]) {
        lock.withLock { updateNombreResults = results }
    }

    var updateNombreCalls: [String] { lock.withLock { _updateNombreCalls } }

    /// When set, `updateNombre` waits at the gate before answering.
    var updateGate: Gate? {
        get { lock.withLock { _updateGate } }
        set { lock.withLock { _updateGate = newValue } }
    }

    func updateNombre(_ nombre: String) async throws -> CurrentUser {
        await updateGate?.wait()
        let result = lock.withLock {
            _updateNombreCalls.append(nombre)
            return updateNombreResults.count > 1 ? updateNombreResults.removeFirst() : updateNombreResults[0]
        }
        return try result.get()
    }

    func setLogoutResult(_ result: Result<Void, any Error>) { lock.withLock { logoutResult = result } }

    /// Makes `logout()` take this long (cancellable), to test that sign-out does not wait forever.
    func setLogoutDelay(_ delay: Duration?) { lock.withLock { _logoutDelay = delay } }

    /// Runs when `logout()` is called, before it answers (to observe what the app had by then).
    func setOnLogout(_ observer: @escaping @Sendable () -> Void) { lock.withLock { _onLogout = observer } }

    var logoutCalls: Int { lock.withLock { _logoutCalls } }

    func setLogoutEverywhereResult(_ result: Result<Void, any Error>) {
        lock.withLock { logoutEverywhereResult = result }
    }

    var logoutEverywhereCalls: Int { lock.withLock { _logoutEverywhereCalls } }

    func logoutEverywhere() async throws {
        let result = lock.withLock {
            _logoutEverywhereCalls += 1
            return logoutEverywhereResult
        }
        try result.get()
    }

    func logout() async throws {
        let (result, delay, observer) = lock.withLock {
            _logoutCalls += 1
            return (logoutResult, _logoutDelay, _onLogout)
        }
        observer?()
        if let delay { try await Task.sleep(for: delay) }
        try result.get()
    }

    func setDeleteResult(_ result: Result<Void, any Error>) { lock.withLock { deleteResult = result } }

    /// The confirmation text each `deleteAccount` call received.
    var deleteCalls: [String] { lock.withLock { _deleteCalls } }

    /// When set, `deleteAccount` waits at the gate before answering.
    var deleteGate: Gate? {
        get { lock.withLock { _deleteGate } }
        set { lock.withLock { _deleteGate = newValue } }
    }

    var exportResultValue: Result<Data, any Error> {
        get { lock.withLock { exportResult } }
        set { lock.withLock { exportResult = newValue } }
    }
    var exportCalls: Int { lock.withLock { _exportCalls } }
    var exportGate: Gate? {
        get { lock.withLock { _exportGate } }
        set { lock.withLock { _exportGate = newValue } }
    }

    func exportarMovimientos() async throws -> Data {
        await exportGate?.wait()
        let result = lock.withLock {
            _exportCalls += 1
            return exportResult
        }
        return try result.get()
    }

    func deleteAccount(confirmation: String) async throws {
        await deleteGate?.wait()
        let result = lock.withLock {
            _deleteCalls.append(confirmation)
            return deleteResult
        }
        try result.get()
    }

    func resumen(periodo: Periodo?) async throws -> ResumenMes {
        let result = lock.withLock {
            _resumenCalls.append(periodo)
            return resumenResult
        }
        return try result.get()
    }

    func lectura(periodo: Periodo?) async throws -> LecturaMes {
        let result = lock.withLock {
            _lecturaCalls.append(periodo)
            return lecturaResult
        }
        return try result.get()
    }

    var periodosCalls: Int { lock.withLock { _periodosCalls } }

    func periodos() async throws -> [Periodo] {
        try lock.withLock { _periodosCalls += 1; return periodosResult }.get()
    }

    func version() async throws -> VersionInfo { try versionResult.get() }
    func authCapabilities() async throws -> AuthCapabilities {
        let result = lock.withLock {
            _capabilitiesCalls += 1
            return capabilitiesResult
        }
        return try result.get()
    }

    func signInWithApple(
        identityToken: String, nonce: String, nombre: String?, authorizationCode: String?
    ) async throws -> Session {
        lock.withLock { _signInCalls.append(SignInCall(
                identityToken: identityToken, nonce: nonce, nombre: nombre, authorizationCode: authorizationCode
            )) }
        return try signInResult.get()
    }

    func signInWithGoogle(idToken: String) async throws -> Session {
        lock.withLock { _googleSignInCalls.append(idToken) }
        return try googleSignInResult.get()
    }

    func signInWithPassword(email: String, password: String) async throws -> Session {
        let gate = lock.withLock {
            _passwordSignInCalls.append(PasswordSignInCall(email: email, password: password))
            return passwordSignInGate
        }
        await gate?.wait()
        return try passwordSignInResult.get()
    }

    func signInAnonymously() async throws -> Session {
        let result = lock.withLock {
            _anonymousSignInCalls += 1
            return anonymousSignInResult
        }
        return try result.get()
    }

    func linkWithApple(
        identityToken: String, nonce: String, nombre: String?, authorizationCode: String?
    ) async throws -> Session {
        let result = lock.withLock {
            _linkAppleCalls.append(SignInCall(
                identityToken: identityToken, nonce: nonce, nombre: nombre, authorizationCode: authorizationCode
            ))
            return linkAppleResult
        }
        return try result.get()
    }

    func linkWithGoogle(idToken: String) async throws -> Session {
        let result = lock.withLock {
            _linkGoogleCalls.append(idToken)
            return linkGoogleResult
        }
        return try result.get()
    }

    func mergeAnonymousAccount(originToken: String) async throws {
        let (result, gate) = lock.withLock {
            _mergeCalls.append(originToken)
            return (mergeResult, mergeGate)
        }
        await gate?.wait()
        try result.get()
    }

    func currentUser() async throws -> CurrentUser {
        let result = lock.withLock {
            _currentUserCalls += 1
            return currentUserResult
        }
        return try result.get()
    }
}

/// Holds a fake call until the test lets it go, to observe the in-between state.
actor Gate {
    private var continuation: CheckedContinuation<Void, Never>?
    private var isOpen = false

    func wait() async {
        if isOpen { return }
        await withCheckedContinuation { continuation = $0 }
    }

    func open() {
        isOpen = true
        continuation?.resume()
        continuation = nil
    }

    func waitUntilWaiting() async {
        for _ in 0..<500 where continuation == nil {
            try? await Task.sleep(for: .milliseconds(10))
        }
    }
}
