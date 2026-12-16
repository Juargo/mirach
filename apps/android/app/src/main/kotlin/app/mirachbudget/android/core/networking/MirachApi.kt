package app.mirachbudget.android.core.networking

import app.mirachbudget.android.core.staging.CartolaFile
import app.mirachbudget.android.core.session.Session

/** What the first screen shows from the public `GET /version` endpoint. */
data class VersionInfo(val version: String, val commit: String)

/**
 * What screens need from the API. Screens depend on this interface, never on the generated types,
 * so a contract change is absorbed in the adapter. Mirrors `MirachAPI` on iOS; endpoints are added
 * here as the screens that use them are built.
 */
interface MirachApi {
    /** Public `GET /version`: the deployed build of the API. */
    suspend fun version(): VersionInfo

    /** `GET /api/auth/capabilities`: which providers can be offered. Needs only the API key. */
    suspend fun capabilities(): AuthCapabilities

    /**
     * `POST /api/auth/google/token`. Throws [InvalidCredentialsException], [ApiKeyRejectedException],
     * [SignInUnavailableException] (404), [RateLimitedException] or [ApiException].
     */
    suspend fun signInWithGoogle(idToken: String): Session

    /** `POST /api/auth/login` (App Review account, ADR-051). Same errors as Google, minus 404. */
    suspend fun signInWithPassword(email: String, password: String): Session

    /**
     * `POST /api/auth/anonimo` with the accepted legal versions: creates an account with no identity
     * (ADR-013) and answers its session, marked anonymous. Throws [ApiKeyRejectedException],
     * [RateLimitedException] or [ApiException].
     */
    suspend fun signInAnonymously(): Session

    /**
     * `POST /api/cuenta/vincular/google`: attaches a Google identity to the caller's anonymous
     * account and answers the ordinary session that replaces the anonymous one. Throws
     * [AccountAlreadyExistsException] (409 `CUENTA_YA_EXISTE`), [SignInUnavailableException] (404),
     * [RateLimitedException], [SessionExpiredException] on 401 `SESION_INVALIDA`, and [ApiException]
     * otherwise: a token that did not verify is a 400, never a 401.
     */
    suspend fun linkWithGoogle(idToken: String): Session

    /**
     * `POST /api/cuenta/fusionar`: merges the anonymous account that owns [originToken] into the
     * caller's account (ADR-014). Throws [MergeOriginInvalidException] (409 `ORIGEN_INVALIDO`),
     * [SessionExpiredException] when the caller's own session is rejected, and [ApiException] otherwise.
     */
    suspend fun mergeAnonymousAccount(originToken: String)

    /**
     * `GET /api/auth/me`. Throws [SessionExpiredException] on 401 `SESION_INVALIDA` (also reported
     * once through the [SessionExpiryRelay]) and [ApiKeyRejectedException] on `API_KEY_INVALIDA`.
     */
    suspend fun currentUser(): CurrentUser

    /**
     * `PATCH /api/perfil` with only the name; answers the updated identity. Throws
     * [InvalidNameException] for `NOMBRE_INVALIDO`, [SessionExpiredException] on 401.
     */
    suspend fun updateNombre(nombre: String): CurrentUser

    /**
     * `GET /api/perfil/presupuesto`: the stored budget profile, or `null` for a custom one (no card
     * to select). Throws [SessionExpiredException] on 401.
     */
    suspend fun perfilPresupuesto(): PerfilPredefinido?

    /**
     * `PUT /api/perfil/presupuesto` with only `{"perfil": id}`: the cut-off day and the declared income
     * stay as they are. Answers the stored profile. Throws [ApiException] for the 400 and
     * [SessionExpiredException] on 401.
     */
    suspend fun cambiarPerfilPresupuesto(perfil: PerfilPredefinido): PerfilPredefinido?

    /**
     * `GET /api/perfil/presupuesto`: the declared monthly income in whole pesos, or `null` when the
     * person never declared one (PER-02). Throws [SessionExpiredException] on 401.
     */
    suspend fun ingresoDeclarado(): Long?

    /**
     * `PUT /api/perfil/presupuesto` with `{"perfil": id, "ingresoDeclarado": "<pesos>"}`: the contract
     * requires `perfil`, so the income of the onboarding travels with it. Same answer and errors as
     * the save without an income.
     */
    suspend fun cambiarPerfilPresupuesto(perfil: PerfilPredefinido, ingresoDeclarado: Long): PerfilPredefinido?

    /**
     * `GET /api/perfil/presupuesto`, whole: profile, targets, cut-off day and declared income
     * (screens 48 and 51). Throws [SessionExpiredException] on 401.
     */
    suspend fun presupuestoGuardado(): PresupuestoGuardado

    /**
     * `PUT /api/perfil/presupuesto` with the saved profile (and its targets when it is custom) plus
     * only the [cambio]: the other field is absent from the JSON so it does not change. Answers the
     * stored budget. Throws [ApiException] for the 400 and [SessionExpiredException] on 401.
     */
    suspend fun cambiarPresupuesto(actual: PresupuestoGuardado, cambio: CambioPresupuesto): PresupuestoGuardado

    /**
     * `GET /api/plan`: the plan of the account, decided by the server (ADR-006). Throws
     * [SessionExpiredException] on 401.
     */
    suspend fun plan(): PlanCuenta

    /** `POST /api/auth/logout`: revokes the session on the server. Throws on any failure; the caller signs out locally either way. */
    suspend fun logout()

    /**
     * `DELETE /api/sesiones`: revokes every session of the account, this one included. Unlike [logout]
     * it is not best effort: throws [ApiException] for anything but 204 (409 `CUENTA_ANONIMA` too) and
     * [SessionExpiredException] on 401. The caller signs out locally only when it returns.
     */
    suspend fun signOutEverywhere()

    /**
     * `DELETE /api/cuenta` with `{"confirmacion": confirmacion}`. Throws [ConfirmationRejectedException]
     * for `CONFIRMACION_INVALIDA` and [SessionExpiredException] on 401.
     */
    suspend fun deleteAccount(confirmacion: String)

    /** `GET /api/resumen`. `null` lets the API resolve the latest month with movements. */
    suspend fun resumen(periodo: Periodo?): ResumenMes

    /** `GET /api/resumen/lectura`: phrase, «datos hasta» and «sin gastar» of the same month as [resumen]. */
    suspend fun lectura(periodo: Periodo?): LecturaMes

    /** `GET /api/periodos`: months with movements, most recent first. */
    suspend fun periodos(): List<Periodo>

    /**
     * `POST /api/ingestas/preview`: reads the statement and saves nothing. [password] only for a
     * protected PDF (an empty one is not sent). Throws [IngestaException] for the answers the
     * catalog names and [SessionExpiredException] on 401.
     */
    suspend fun previewIngesta(file: CartolaFile, password: String?): CartolaPreview

    /**
     * `POST /api/ingestas/commit`: the API keeps no preview, so the same file and password go again.
     * [edits] holds only the rows the person reclassified. Same errors as [previewIngesta].
     */
    suspend fun commitIngesta(file: CartolaFile, password: String?, edits: List<CartolaEdit>): CartolaCommitResult

    /** `GET /api/categorias`: the user's categories, for naming and changing a row's classification. */
    suspend fun categorias(): CatalogoCategorias

    /** `POST /api/categorias` with at most one «contains» pattern. Throws [CategoriaException] for the 400 and 409 the catalog names. */
    suspend fun crearCategoria(nueva: NuevaCategoria): CategoriaCatalogo

    /**
     * `GET /api/movimientos/exportar` (PRI-04): the CSV exactly as the server sent it (UTF-8 with
     * BOM), never parsed. Throws [SessionExpiredException] on 401 and [ApiException] otherwise.
     */
    suspend fun exportarMovimientos(): ByteArray

    /** `GET /api/consentimientos`: whether the statement-processing consent is in force. */
    suspend fun consentimientos(): Consentimientos

    /** `POST /api/consentimientos` `{tipo: "cartolas", version: LegalDocuments.VERSION}` (PRI-02). */
    suspend fun aceptarConsentimientoCartolas()

    /**
     * `POST /api/eventos` with one [event] stamped now. Throws [SessionExpiredException] on 401 and
     * [ApiException] otherwise; callers that must not care use [sendEventQuietly].
     */
    suspend fun sendEvent(event: ProductEvent)

    /**
     * `DELETE /api/consentimientos/cartolas` (PRI-06): new imports are blocked until accepted again.
     * Idempotent on the server. Throws [SessionExpiredException] on 401 and [ApiException] otherwise.
     */
    suspend fun revocarConsentimientoCartolas()

    /** `GET /api/ingestas`: the user's imports, newest first (the server's order is kept). */
    suspend fun cartolasSubidas(): List<CartolaSubida>

    /**
     * `GET /api/ingestas/{id}`: one import with its summary and movements. Throws
     * [CartolaNotFoundException] on 404 and [SessionExpiredException] on 401.
     */
    suspend fun cartolaDetalle(id: String): CartolaDetalle

    /**
     * `DELETE /api/ingestas/{id}`: deletes the import and its movements. Throws
     * [CartolaNotFoundException] on 404 and [SessionExpiredException] on 401.
     */
    suspend fun eliminarCartola(id: String)

    /**
     * `GET /api/ingresos/mes?periodo` (VIS-10): the month's incomes with the API's own total and count; ignored
     * incomes and overdraft credits come listed and flagged. Throws [SessionExpiredException] on 401.
     */
    suspend fun ingresosMes(periodo: Periodo): IngresosMes

    /**
     * `GET /api/traspasos/sugeridos` (rule 4): the pairs of movements that look like a transfer between the
     * user's own accounts. A `null` [periodo] lets the API pick the latest month; the answer names it.
     * Throws [SessionExpiredException] on 401 and [ApiException] otherwise (403 for a month the plan does not see).
     */
    suspend fun traspasosSugeridos(periodo: Periodo?): TraspasosSugeridos

    /**
     * `POST /api/traspasos`: confirms the pair as one transfer and returns the transfer's id (for [deshacerTraspaso]).
     * Throws [TraspasoException] for 400, 404 and 409, and [SessionExpiredException] on 401.
     */
    suspend fun confirmarTraspaso(cargoId: String, abonoId: String): String

    /** `DELETE /api/traspasos/{id}`. Throws [TraspasoException.NotFound] on 404 and [SessionExpiredException] on 401. */
    suspend fun deshacerTraspaso(id: String)

    /**
     * `POST /api/traspasos/descartados`: the pair is never suggested again (idempotent; the API has no undo).
     * Throws [TraspasoException.NotFound] on 404 and [SessionExpiredException] on 401.
     */
    suspend fun descartarTraspaso(cargoId: String, abonoId: String)

    /** `GET /api/buckets/{bucket}/detalle?periodo`: the bucket's month, grouped by category. */
    suspend fun bucketDetalle(bucket: Bucket, periodo: Periodo): BucketDetalle

    /**
     * `PATCH /api/transacciones/{id}/categoria`; the movement becomes a manual classification.
     * [aplicarAParecidos] also saves the suggested pattern and moves the month's coinciding movements
     * (CLA-03). Throws [ReclasificarException] for 400 and 404.
     */
    suspend fun reclasificar(transaccionId: String, categoriaId: String, aplicarAParecidos: Periodo? = null): Reclasificacion

    /**
     * `PATCH /api/transacciones/{id}/ignorado` (MOV-04): [ignorado] `true` leaves the movement out of every
     * total, `false` counts it again. Returns the flag as the API saved it. Throws
     * [ReclasificarException.MovementNotFound] on 404 and [SessionExpiredException] on 401.
     */
    suspend fun ignorarMovimiento(transaccionId: String, ignorado: Boolean): Boolean

    /**
     * `POST /api/movimientos` (MOV-02): saves a movement typed by hand. Throws
     * [MovimientoManualException.Rechazado] for 400 (its `code` names the field), [MovimientoManualException.PlusRequerido]
     * for 403 and [SessionExpiredException] for 401.
     */
    suspend fun registrarMovimientoManual(movimiento: NuevoMovimientoManual)

    /**
     * `DELETE /api/movimientos/{id}` (MOV-10): deletes a movement typed by hand. Throws
     * [ReclasificarException.MovementNotFound] on 404 (it no longer exists, or it came from a statement) and
     * [SessionExpiredException] on 401.
     */
    suspend fun eliminarMovimientoManual(id: String)

    /** `GET /api/transacciones/{id}/parecidos`: what «Aplicar a …» would do. Throws [ReclasificarException] for 404. */
    suspend fun parecidos(transaccionId: String, categoriaId: String, periodo: Periodo): Parecidos

    /** `PATCH /api/categorias/{id}` with only what changed. Throws [CategoriaException], including [CategoriaException.NotFound] and [CategoriaException.IsInternal]. */
    suspend fun actualizarCategoria(id: String, cambios: CategoriaCambios): CategoriaCatalogo

    /** `DELETE /api/categorias/{id}`: its movements go to «Desconocido». Throws [CategoriaException.NotFound] or [CategoriaException.IsInternal]. */
    suspend fun eliminarCategoria(id: String)

    /**
     * `POST /api/patrones`, always «contains» (CLA-14). [moverDelPeriodo] also moves that month's
     * coinciding movements (CLA-15). Throws [PatronException].
     */
    suspend fun crearPatron(categoriaId: String, patron: String, moverDelPeriodo: Periodo?): PatronCreado

    /** `POST /api/patrones/vista-previa` without a month: the API uses the latest month with data. Throws [PatronException]. */
    suspend fun vistaPreviaPatron(categoriaId: String, patron: String): VistaPreviaPatron

    /** `PATCH /api/patrones/{id}` with only what changed; moving it moves no movements. Throws [PatronException]. */
    suspend fun actualizarPatron(id: String, cambios: PatronCambios): PatronCategoria

    /** `DELETE /api/patrones/{id}`. Throws [PatronException.PatternNotFound] on 404. */
    suspend fun eliminarPatron(id: String)
}

/** The server answered with a non-2xx status. */
class ApiException(val status: Int) : Exception("HTTP $status")
