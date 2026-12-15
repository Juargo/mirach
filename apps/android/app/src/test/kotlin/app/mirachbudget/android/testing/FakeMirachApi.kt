package app.mirachbudget.android.testing

import app.mirachbudget.android.core.staging.CartolaFile
import app.mirachbudget.android.core.networking.AuthCapabilities
import app.mirachbudget.android.core.networking.Bucket
import app.mirachbudget.android.core.networking.IngresosMes
import app.mirachbudget.android.core.networking.BucketDetalle
import app.mirachbudget.android.core.networking.CategoriaCambios
import app.mirachbudget.android.core.networking.Parecidos
import app.mirachbudget.android.core.networking.CambioPresupuesto
import app.mirachbudget.android.core.networking.PerfilPredefinido
import app.mirachbudget.android.core.networking.ProductEvent
import app.mirachbudget.android.core.networking.PresupuestoGuardado
import app.mirachbudget.android.core.networking.PatronCambios
import app.mirachbudget.android.core.networking.PlanCuenta
import app.mirachbudget.android.core.networking.PatronCategoria
import app.mirachbudget.android.core.networking.PatronCreado
import app.mirachbudget.android.core.networking.Reclasificacion
import app.mirachbudget.android.core.networking.VistaPreviaPatron
import app.mirachbudget.android.core.networking.CartolaCommitResult
import app.mirachbudget.android.core.networking.CartolaEdit
import app.mirachbudget.android.core.networking.CartolaPreview
import app.mirachbudget.android.core.networking.CartolaDetalle
import app.mirachbudget.android.core.networking.CartolaSubida
import app.mirachbudget.android.core.networking.CatalogoCategorias
import app.mirachbudget.android.core.networking.CategoriaCatalogo
import app.mirachbudget.android.core.networking.Consentimientos
import app.mirachbudget.android.core.networking.CurrentUser
import app.mirachbudget.android.core.networking.LecturaMes
import app.mirachbudget.android.core.networking.MirachApi
import app.mirachbudget.android.core.networking.NuevaCategoria
import app.mirachbudget.android.core.networking.NuevoMovimientoManual
import app.mirachbudget.android.core.networking.Periodo
import app.mirachbudget.android.core.networking.ResumenMes
import app.mirachbudget.android.core.networking.TraspasosSugeridos
import app.mirachbudget.android.core.networking.VersionInfo
import app.mirachbudget.android.core.session.Session

/** Scriptable [MirachApi]: each endpoint runs the lambda a test assigns; unscripted calls fail loudly. */
class FakeMirachApi : MirachApi {
    var onVersion: suspend () -> VersionInfo = { error("version() not scripted") }
    var onCapabilities: suspend () -> AuthCapabilities = { error("capabilities() not scripted") }
    var onGoogle: suspend (String) -> Session = { error("signInWithGoogle() not scripted") }
    var onPassword: suspend (String, String) -> Session = { _, _ -> error("signInWithPassword() not scripted") }
    var onCurrentUser: suspend () -> CurrentUser = { error("currentUser() not scripted") }
    var onAnonymous: suspend () -> Session = { error("signInAnonymously() not scripted") }
    var onLinkGoogle: suspend (String) -> Session = { error("linkWithGoogle() not scripted") }
    var onMerge: suspend (String) -> Unit = { error("mergeAnonymousAccount() not scripted") }

    var onResumen: suspend (Periodo?) -> ResumenMes = { error("resumen() not scripted") }
    /** Unscripted, `lectura()` fails like any other error: the home screen ignores it. */
    var onLectura: suspend (Periodo?) -> LecturaMes = { error("lectura() not scripted") }
    var onPeriodos: suspend () -> List<Periodo> = { error("periodos() not scripted") }
    var onIngresosMes: suspend (Periodo) -> IngresosMes = { error("ingresosMes() not scripted") }

    var onUpdateNombre: suspend (String) -> CurrentUser = { error("updateNombre() not scripted") }
    var onPerfilPresupuesto: suspend () -> PerfilPredefinido? = { error("perfilPresupuesto() not scripted") }
    var onCambiarPerfilPresupuesto: suspend (PerfilPredefinido) -> PerfilPredefinido? = { error("cambiarPerfilPresupuesto() not scripted") }
    var onIngresoDeclarado: suspend () -> Long? = { error("ingresoDeclarado() not scripted") }
    var onPresupuestoGuardado: suspend () -> PresupuestoGuardado = { error("presupuestoGuardado() not scripted") }
    var onCambiarPresupuesto: suspend (PresupuestoGuardado, CambioPresupuesto) -> PresupuestoGuardado = { _, _ -> error("cambiarPresupuesto() not scripted") }
    var onPlan: suspend () -> PlanCuenta = { error("plan() not scripted") }
    var onLogout: suspend () -> Unit = {}
    var onSignOutEverywhere: suspend () -> Unit = {}
    var onDeleteAccount: suspend (String) -> Unit = {}

    var onPreviewIngesta: suspend (CartolaFile, String?) -> CartolaPreview = { _, _ -> error("previewIngesta() not scripted") }
    var onCommitIngesta: suspend (CartolaFile, String?, List<CartolaEdit>) -> CartolaCommitResult =
        { _, _, _ -> error("commitIngesta() not scripted") }
    var onCategorias: suspend () -> CatalogoCategorias = { error("categorias() not scripted") }
    var onCrearCategoria: suspend (NuevaCategoria) -> CategoriaCatalogo = { error("crearCategoria() not scripted") }
    var onConsentimientos: suspend () -> Consentimientos = { error("consentimientos() not scripted") }
    var onAceptarConsentimientoCartolas: suspend () -> Unit = {}
    var onRevocarConsentimientoCartolas: suspend () -> Unit = {}
    var onSendEvent: suspend (ProductEvent) -> Unit = {}
    /** Every product event sent, in order. */
    val events = mutableListOf<ProductEvent>()
    /** Every «¿Te sirvió este resumen?» answer sent, in order: `true` for «Sí». */
    val respuestasTeSirvio get() = events.filterIsInstance<ProductEvent.SummaryHelpful>().map { it.helpful }
    var onCartolasSubidas: suspend () -> List<CartolaSubida> = { error("cartolasSubidas() not scripted") }
    var onExportarMovimientos: suspend () -> ByteArray = { error("exportarMovimientos() not scripted") }
    var exportCalls = 0
    var onCartolaDetalle: suspend (String) -> CartolaDetalle = { error("cartolaDetalle() not scripted") }
    var onEliminarCartola: suspend (String) -> Unit = {}
    var onBucketDetalle: suspend (Bucket, Periodo) -> BucketDetalle = { _, _ -> error("bucketDetalle() not scripted") }
    var onReclasificar: suspend (String, String, Periodo?) -> Reclasificacion = { _, _, _ -> error("reclasificar() not scripted") }
    var onRegistrarMovimientoManual: suspend (NuevoMovimientoManual) -> Unit = {}
    var onEliminarMovimientoManual: suspend (String) -> Unit = {}
    var onIgnorarMovimiento: suspend (String, Boolean) -> Boolean = { _, ignorado -> ignorado }
    var onTraspasosSugeridos: suspend (Periodo?) -> TraspasosSugeridos = { error("traspasosSugeridos() not scripted") }
    var onConfirmarTraspaso: suspend (String, String) -> String = { _, _ -> error("confirmarTraspaso() not scripted") }
    var onDeshacerTraspaso: suspend (String) -> Unit = {}
    var onDescartarTraspaso: suspend (String, String) -> Unit = { _, _ -> }
    var onParecidos: suspend (String, String, Periodo) -> Parecidos = { _, _, _ -> error("parecidos() not scripted") }
    var onActualizarCategoria: suspend (String, CategoriaCambios) -> CategoriaCatalogo =
        { _, _ -> error("actualizarCategoria() not scripted") }
    var onEliminarCategoria: suspend (String) -> Unit = {}
    var onCrearPatron: suspend (String, String, Periodo?) -> PatronCreado = { _, _, _ -> error("crearPatron() not scripted") }
    var onVistaPreviaPatron: suspend (String, String) -> VistaPreviaPatron = { _, _ -> error("vistaPreviaPatron() not scripted") }
    var onActualizarPatron: suspend (String, PatronCambios) -> PatronCategoria = { _, _ -> error("actualizarPatron() not scripted") }
    var onEliminarPatron: suspend (String) -> Unit = {}

    val googleTokens = mutableListOf<String>()
    val passwordAttempts = mutableListOf<Pair<String, String>>()
    var currentUserCalls = 0
    var capabilitiesCalls = 0
    var anonymousCalls = 0
    val linkGoogleTokens = mutableListOf<String>()

    /** The origin token of every merge, as sent. */
    val mergeCalls = mutableListOf<String>()
    val resumenCalls = mutableListOf<Periodo?>()
    val lecturaCalls = mutableListOf<Periodo?>()
    var periodosCalls = 0
    val ingresosMesCalls = mutableListOf<Periodo>()
    val updateNombreCalls = mutableListOf<String>()
    var perfilPresupuestoCalls = 0
    val cambiarPerfilPresupuestoCalls = mutableListOf<PerfilPredefinido>()
    var ingresoDeclaradoCalls = 0
    var presupuestoGuardadoCalls = 0
    /** Budget changes: the saved budget they were built from and the one field changed. */
    val cambiarPresupuestoCalls = mutableListOf<Pair<PresupuestoGuardado, CambioPresupuesto>>()
    /** Saves that carried an income: the profile and the pesos. They answer through [onCambiarPerfilPresupuesto]. */
    val cambiarConIngresoCalls = mutableListOf<Pair<PerfilPredefinido, Long>>()
    var planCalls = 0
    var logoutCalls = 0
    var signOutEverywhereCalls = 0
    val deleteCalls = mutableListOf<String>()
    val previewCalls = mutableListOf<Pair<CartolaFile, String?>>()

    /** One entry per commit: the file, the password and the edits, as sent. */
    val commitCalls = mutableListOf<Triple<CartolaFile, String?, List<CartolaEdit>>>()
    var categoriasCalls = 0
    val crearCategoriaCalls = mutableListOf<NuevaCategoria>()
    var consentimientosCalls = 0
    var aceptarConsentimientoCalls = 0
    var revocarConsentimientoCalls = 0
    var cartolasSubidasCalls = 0
    val cartolaDetalleCalls = mutableListOf<String>()
    val eliminarCartolaCalls = mutableListOf<String>()
    val bucketDetalleCalls = mutableListOf<Pair<Bucket, Periodo>>()
    /** One entry per call: movement, category and `aplicarAParecidos`, as sent. */
    val reclasificarCalls = mutableListOf<Triple<String, String, Periodo?>>()
    /** One entry per call: movement and the flag sent. */
    /** One entry per call: the movement as the app sent it. */
    val registrarManualCalls = mutableListOf<NuevoMovimientoManual>()
    val eliminarManualCalls = mutableListOf<String>()
    val ignorarCalls = mutableListOf<Pair<String, Boolean>>()
    val traspasosSugeridosCalls = mutableListOf<Periodo?>()
    /** One entry per call: charge id and credit id, as sent. */
    val confirmarTraspasoCalls = mutableListOf<Pair<String, String>>()
    val deshacerTraspasoCalls = mutableListOf<String>()
    val descartarTraspasoCalls = mutableListOf<Pair<String, String>>()
    val parecidosCalls = mutableListOf<Triple<String, String, Periodo>>()
    val actualizarCategoriaCalls = mutableListOf<Pair<String, CategoriaCambios>>()
    val eliminarCategoriaCalls = mutableListOf<String>()
    val crearPatronCalls = mutableListOf<Triple<String, String, Periodo?>>()
    val vistaPreviaPatronCalls = mutableListOf<Pair<String, String>>()
    val actualizarPatronCalls = mutableListOf<Pair<String, PatronCambios>>()
    val eliminarPatronCalls = mutableListOf<String>()

    override suspend fun version() = onVersion()
    override suspend fun capabilities(): AuthCapabilities {
        capabilitiesCalls++
        return onCapabilities()
    }

    override suspend fun signInAnonymously(): Session {
        anonymousCalls++
        return onAnonymous()
    }

    override suspend fun linkWithGoogle(idToken: String): Session {
        linkGoogleTokens += idToken
        return onLinkGoogle(idToken)
    }

    override suspend fun mergeAnonymousAccount(originToken: String) {
        mergeCalls += originToken
        onMerge(originToken)
    }

    override suspend fun signInWithGoogle(idToken: String): Session {
        googleTokens += idToken
        return onGoogle(idToken)
    }

    override suspend fun signInWithPassword(email: String, password: String): Session {
        passwordAttempts += email to password
        return onPassword(email, password)
    }

    override suspend fun currentUser(): CurrentUser {
        currentUserCalls++
        return onCurrentUser()
    }

    override suspend fun updateNombre(nombre: String): CurrentUser {
        updateNombreCalls += nombre
        return onUpdateNombre(nombre)
    }

    override suspend fun perfilPresupuesto(): PerfilPredefinido? {
        perfilPresupuestoCalls++
        return onPerfilPresupuesto()
    }

    override suspend fun presupuestoGuardado(): PresupuestoGuardado {
        presupuestoGuardadoCalls++
        return onPresupuestoGuardado()
    }

    override suspend fun cambiarPresupuesto(actual: PresupuestoGuardado, cambio: CambioPresupuesto): PresupuestoGuardado {
        cambiarPresupuestoCalls += actual to cambio
        return onCambiarPresupuesto(actual, cambio)
    }

    override suspend fun plan(): PlanCuenta {
        planCalls++
        return onPlan()
    }

    override suspend fun ingresoDeclarado(): Long? {
        ingresoDeclaradoCalls++
        return onIngresoDeclarado()
    }

    override suspend fun cambiarPerfilPresupuesto(perfil: PerfilPredefinido, ingresoDeclarado: Long): PerfilPredefinido? {
        cambiarConIngresoCalls += perfil to ingresoDeclarado
        return onCambiarPerfilPresupuesto(perfil)
    }

    override suspend fun cambiarPerfilPresupuesto(perfil: PerfilPredefinido): PerfilPredefinido? {
        cambiarPerfilPresupuestoCalls += perfil
        return onCambiarPerfilPresupuesto(perfil)
    }

    override suspend fun logout() {
        logoutCalls++
        onLogout()
    }

    override suspend fun signOutEverywhere() {
        signOutEverywhereCalls++
        onSignOutEverywhere()
    }

    override suspend fun exportarMovimientos(): ByteArray {
        exportCalls++
        return onExportarMovimientos()
    }

    override suspend fun deleteAccount(confirmacion: String) {
        deleteCalls += confirmacion
        onDeleteAccount(confirmacion)
    }

    override suspend fun resumen(periodo: Periodo?): ResumenMes {
        resumenCalls += periodo
        return onResumen(periodo)
    }

    override suspend fun lectura(periodo: Periodo?): LecturaMes {
        lecturaCalls += periodo
        return onLectura(periodo)
    }

    override suspend fun ingresosMes(periodo: Periodo): IngresosMes {
        ingresosMesCalls += periodo
        return onIngresosMes(periodo)
    }

    override suspend fun periodos(): List<Periodo> {
        periodosCalls++
        return onPeriodos()
    }

    override suspend fun previewIngesta(file: CartolaFile, password: String?): CartolaPreview {
        previewCalls += file to password
        return onPreviewIngesta(file, password)
    }

    override suspend fun commitIngesta(file: CartolaFile, password: String?, edits: List<CartolaEdit>): CartolaCommitResult {
        commitCalls += Triple(file, password, edits)
        return onCommitIngesta(file, password, edits)
    }

    override suspend fun categorias(): CatalogoCategorias {
        categoriasCalls++
        return onCategorias()
    }

    override suspend fun crearCategoria(nueva: NuevaCategoria): CategoriaCatalogo {
        crearCategoriaCalls += nueva
        return onCrearCategoria(nueva)
    }

    override suspend fun consentimientos(): Consentimientos {
        consentimientosCalls++
        return onConsentimientos()
    }

    override suspend fun aceptarConsentimientoCartolas() {
        aceptarConsentimientoCalls++
        onAceptarConsentimientoCartolas()
    }

    override suspend fun sendEvent(event: ProductEvent) {
        events += event
        onSendEvent(event)
    }

    override suspend fun revocarConsentimientoCartolas() {
        revocarConsentimientoCalls++
        onRevocarConsentimientoCartolas()
    }

    override suspend fun cartolasSubidas(): List<CartolaSubida> {
        cartolasSubidasCalls++
        return onCartolasSubidas()
    }

    override suspend fun cartolaDetalle(id: String): CartolaDetalle {
        cartolaDetalleCalls += id
        return onCartolaDetalle(id)
    }

    override suspend fun eliminarCartola(id: String) {
        eliminarCartolaCalls += id
        onEliminarCartola(id)
    }

    override suspend fun bucketDetalle(bucket: Bucket, periodo: Periodo): BucketDetalle {
        bucketDetalleCalls += bucket to periodo
        return onBucketDetalle(bucket, periodo)
    }

    override suspend fun reclasificar(transaccionId: String, categoriaId: String, aplicarAParecidos: Periodo?): Reclasificacion {
        reclasificarCalls += Triple(transaccionId, categoriaId, aplicarAParecidos)
        return onReclasificar(transaccionId, categoriaId, aplicarAParecidos)
    }

    override suspend fun registrarMovimientoManual(movimiento: NuevoMovimientoManual) {
        registrarManualCalls += movimiento
        onRegistrarMovimientoManual(movimiento)
    }

    override suspend fun eliminarMovimientoManual(id: String) {
        eliminarManualCalls += id
        onEliminarMovimientoManual(id)
    }

    override suspend fun ignorarMovimiento(transaccionId: String, ignorado: Boolean): Boolean {
        ignorarCalls += transaccionId to ignorado
        return onIgnorarMovimiento(transaccionId, ignorado)
    }

    override suspend fun traspasosSugeridos(periodo: Periodo?): TraspasosSugeridos {
        traspasosSugeridosCalls += periodo
        return onTraspasosSugeridos(periodo)
    }

    override suspend fun confirmarTraspaso(cargoId: String, abonoId: String): String {
        confirmarTraspasoCalls += cargoId to abonoId
        return onConfirmarTraspaso(cargoId, abonoId)
    }

    override suspend fun deshacerTraspaso(id: String) {
        deshacerTraspasoCalls += id
        onDeshacerTraspaso(id)
    }

    override suspend fun descartarTraspaso(cargoId: String, abonoId: String) {
        descartarTraspasoCalls += cargoId to abonoId
        onDescartarTraspaso(cargoId, abonoId)
    }

    override suspend fun parecidos(transaccionId: String, categoriaId: String, periodo: Periodo): Parecidos {
        parecidosCalls += Triple(transaccionId, categoriaId, periodo)
        return onParecidos(transaccionId, categoriaId, periodo)
    }

    override suspend fun actualizarCategoria(id: String, cambios: CategoriaCambios): CategoriaCatalogo {
        actualizarCategoriaCalls += id to cambios
        return onActualizarCategoria(id, cambios)
    }

    override suspend fun eliminarCategoria(id: String) {
        eliminarCategoriaCalls += id
        onEliminarCategoria(id)
    }

    override suspend fun crearPatron(categoriaId: String, patron: String, moverDelPeriodo: Periodo?): PatronCreado {
        crearPatronCalls += Triple(categoriaId, patron, moverDelPeriodo)
        return onCrearPatron(categoriaId, patron, moverDelPeriodo)
    }

    override suspend fun vistaPreviaPatron(categoriaId: String, patron: String): VistaPreviaPatron {
        vistaPreviaPatronCalls += categoriaId to patron
        return onVistaPreviaPatron(categoriaId, patron)
    }

    override suspend fun actualizarPatron(id: String, cambios: PatronCambios): PatronCategoria {
        actualizarPatronCalls += id to cambios
        return onActualizarPatron(id, cambios)
    }

    override suspend fun eliminarPatron(id: String) {
        eliminarPatronCalls += id
        onEliminarPatron(id)
    }
}
