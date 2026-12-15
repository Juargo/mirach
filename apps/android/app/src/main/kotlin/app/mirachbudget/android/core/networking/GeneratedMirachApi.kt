package app.mirachbudget.android.core.networking

import app.mirachbudget.android.core.staging.CartolaFile
import app.mirachbudget.android.core.api.generated.apis.DefaultApi
import app.mirachbudget.android.core.api.generated.models.ApiAuthAnonimoPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiAuthGoogleTokenPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiAuthLoginPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiCategoriasIdPatchRequest
import app.mirachbudget.android.core.api.generated.models.ApiMovimientosPostRequestAnyOf
import app.mirachbudget.android.core.api.generated.models.ApiMovimientosPostRequestAnyOf1
import app.mirachbudget.android.core.api.generated.models.ApiPatronesIdPatchRequest
import app.mirachbudget.android.core.api.generated.models.ApiPatronesPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiPatronesVistaPreviaPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiTransaccionesIdCategoriaPatchRequest
import app.mirachbudget.android.core.api.generated.models.ApiTransaccionesIdCategoriaPatchRequestAplicarAParecidos
import app.mirachbudget.android.core.api.generated.models.PatronResponse
import app.mirachbudget.android.core.api.generated.models.ApiCategoriasPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiCategoriasPostRequestPatronesInner
import app.mirachbudget.android.core.api.generated.models.ApiConsentimientosGet200ResponseConsentimientosInner
import app.mirachbudget.android.core.api.generated.models.ApiConsentimientosPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiCuentaDeleteRequest
import app.mirachbudget.android.core.api.generated.models.ApiEventosPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiEventosPostRequestEventosInner
import app.mirachbudget.android.core.api.generated.models.ApiEventosPostRequestEventosInnerPropiedades
import app.mirachbudget.android.core.api.generated.models.ApiCuentaFusionarPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiCuentaVincularGooglePostRequest
import app.mirachbudget.android.core.api.generated.models.ApiPerfilPatchRequest
import app.mirachbudget.android.core.api.generated.models.AuthLoginResponse
import app.mirachbudget.android.core.api.generated.models.PerfilPresupuestoMetas
import app.mirachbudget.android.core.api.generated.models.PerfilPresupuestoPersonalizado
import app.mirachbudget.android.core.api.generated.models.PerfilPresupuestoPredefinido
import app.mirachbudget.android.core.api.generated.models.PerfilPresupuestoResponse
import app.mirachbudget.android.core.api.generated.models.TraspasoParRequest
import app.mirachbudget.android.core.api.generated.models.TransaccionesIgnoradoRequest
import app.mirachbudget.android.core.session.Session
import java.io.IOException
import java.time.Instant
import java.time.OffsetDateTime
import java.time.format.DateTimeParseException
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.toRequestBody
import retrofit2.Response

/**
 * [MirachApi] over the generated Retrofit client. It translates responses into app types and
 * deliberately catches no I/O: timeouts, I/O and decoding failures reach the caller as they are,
 * and a coroutine cancellation stays a `CancellationException` (never mapped to an error).
 *
 * [onSessionExpired] receives the token that was rejected whenever an authenticated call gets 401
 * `SESION_INVALIDA`: the single place that notices an expired session, so no screen has to
 * remember to handle it. The token is read when the call starts, so a late answer is attributed to
 * the session it was sent with.
 */
class GeneratedMirachApi(
    private val api: DefaultApi,
    private val cuenta: CuentaApi,
    private val presupuesto: PerfilPresupuestoApi,
    private val export: MovimientosExportApi,
    private val manual: MovimientosManualApi,
    private val tokenProvider: AuthTokenProvider = AuthTokenProvider.None,
    private val onSessionExpired: (String) -> Unit = {},
) : MirachApi {
    override suspend fun version(): VersionInfo {
        val response = api.versionGet()
        if (!response.isSuccessful) throw ApiException(response.code())
        val body = response.body() ?: throw SerializationException("Empty body for GET /version")
        return VersionInfo(version = body.version, commit = body.commit)
    }

    override suspend fun capabilities(): AuthCapabilities {
        val response = api.apiAuthCapabilitiesGet()
        if (response.code() == 401) throw rejectedKey(response)
        val body = response.bodyOrThrow("GET /api/auth/capabilities")
        return AuthCapabilities(
            googleLoginEnabled = body.googleLoginMobileEnabled,
            passwordLoginEnabled = body.passwordLoginEnabled,
        )
    }

    override suspend fun signInWithGoogle(idToken: String): Session =
        toSession(
            api.apiAuthGoogleTokenPost(
                ApiAuthGoogleTokenPostRequest(
                    idToken = idToken,
                    versionPrivacidad = LegalDocuments.VERSION,
                    versionTerminos = LegalDocuments.VERSION,
                ),
            ),
            providerSwitchedOff404 = true,
        )

    override suspend fun signInWithPassword(email: String, password: String): Session =
        toSession(api.apiAuthLoginPost(ApiAuthLoginPostRequest(email = email, password = password)), providerSwitchedOff404 = false)

    override suspend fun signInAnonymously(): Session {
        val response = api.apiAuthAnonimoPost(
            ApiAuthAnonimoPostRequest(versionPrivacidad = LegalDocuments.VERSION, versionTerminos = LegalDocuments.VERSION),
        )
        when (response.code()) {
            // Public endpoint: its only 401 is the client key.
            401 -> throw rejectedKey(response)
            429 -> throw RateLimitedException()
        }
        return session(response.bodyOrThrow("POST /api/auth/anonimo"), isAnonymous = true)
    }

    override suspend fun linkWithGoogle(idToken: String): Session {
        val sentToken = tokenProvider.token()
        val response = api.apiCuentaVincularGooglePost(ApiCuentaVincularGooglePostRequest(idToken = idToken))
        when (response.code()) {
            401 -> throw rejection(response, sentToken)
            404 -> throw SignInUnavailableException()
            409 -> throw if (errorCode(response) == "CUENTA_YA_EXISTE") AccountAlreadyExistsException() else ApiException(409)
            429 -> throw RateLimitedException()
        }
        // The server revoked the anonymous session: this one belongs to an ordinary account.
        return session(response.bodyOrThrow("POST /api/cuenta/vincular/google"), isAnonymous = false)
    }

    override suspend fun mergeAnonymousAccount(originToken: String) {
        // The destination's token: a 401 here is about the caller's own session, never the origin's.
        val sentToken = tokenProvider.token()
        val response = api.apiCuentaFusionarPost(ApiCuentaFusionarPostRequest(tokenOrigen = originToken))
        when (response.code()) {
            401 -> throw rejection(response, sentToken)
            409 -> throw if (errorCode(response) == "ORIGEN_INVALIDO") MergeOriginInvalidException() else ApiException(409)
        }
        if (!response.isSuccessful) throw ApiException(response.code())
    }

    override suspend fun currentUser(): CurrentUser {
        val sentToken = tokenProvider.token()
        val response = api.apiAuthMeGet()
        if (response.code() == 401) throw rejection(response, sentToken)
        val me = response.bodyOrThrow("GET /api/auth/me")
        return CurrentUser(userId = me.userId, nombre = me.nombre, email = me.email)
    }

    override suspend fun updateNombre(nombre: String): CurrentUser {
        val sentToken = tokenProvider.token()
        // Only the name: `email` needs the current password and the app never changes it.
        val response = api.apiPerfilPatch(ApiPerfilPatchRequest(nombre = nombre))
        when (response.code()) {
            400 -> throw if (errorCode(response) == "NOMBRE_INVALIDO") InvalidNameException() else ApiException(400)
            401 -> throw rejection(response, sentToken)
        }
        val me = response.bodyOrThrow("PATCH /api/perfil")
        return CurrentUser(userId = me.userId, nombre = me.nombre, email = me.email)
    }

    override suspend fun perfilPresupuesto(): PerfilPredefinido? {
        val sentToken = tokenProvider.token()
        val response = api.apiPerfilPresupuestoGet()
        if (response.code() == 401) throw rejection(response, sentToken)
        return response.bodyOrThrow("GET /api/perfil/presupuesto").perfil.toPredefinido()
    }

    override suspend fun plan(): PlanCuenta {
        val sentToken = tokenProvider.token()
        val response = api.apiPlanGet()
        if (response.code() == 401) throw rejection(response, sentToken)
        return response.bodyOrThrow("GET /api/plan").toPlanCuenta()
    }

    override suspend fun cambiarPerfilPresupuesto(perfil: PerfilPredefinido): PerfilPredefinido? =
        guardarPresupuesto(PerfilPresupuestoPredefinido(perfil = perfil.toWire()))

    override suspend fun ingresoDeclarado(): Long? {
        val sentToken = tokenProvider.token()
        val response = api.apiPerfilPresupuestoGet()
        if (response.code() == 401) throw rejection(response, sentToken)
        val text = response.bodyOrThrow("GET /api/perfil/presupuesto").ingresoDeclarado ?: return null
        return Money.pesos(text) ?: throw IngestaMapper.malformed("amount $text")
    }

    // Money goes as a decimal string, like it comes; `diaCorte` stays as the server has it.
    override suspend fun cambiarPerfilPresupuesto(perfil: PerfilPredefinido, ingresoDeclarado: Long): PerfilPredefinido? =
        guardarPresupuesto(PerfilPresupuestoPredefinido(perfil = perfil.toWire(), ingresoDeclarado = ingresoDeclarado.toString()))

    override suspend fun presupuestoGuardado(): PresupuestoGuardado {
        val sentToken = tokenProvider.token()
        val response = api.apiPerfilPresupuestoGet()
        if (response.code() == 401) throw rejection(response, sentToken)
        return response.bodyOrThrow("GET /api/perfil/presupuesto").toGuardado()
    }

    // `perfil` is required, so the saved one goes along; only the changed field is set, the other stays out of the JSON.
    override suspend fun cambiarPresupuesto(actual: PresupuestoGuardado, cambio: CambioPresupuesto): PresupuestoGuardado {
        val ingreso = (cambio as? CambioPresupuesto.Ingreso)?.pesos?.toString()
        val dia = (cambio as? CambioPresupuesto.DiaCorte)?.dia
        val sentToken = tokenProvider.token()
        val response = if (actual.perfil != null) {
            presupuesto.apiPerfilPresupuestoPut(
                PerfilPresupuestoPredefinido(perfil = actual.perfil.toWire(), diaCorte = dia, ingresoDeclarado = ingreso),
            )
        } else {
            presupuesto.apiPerfilPresupuestoPutPersonalizado(
                PerfilPresupuestoPersonalizado(
                    metas = PerfilPresupuestoMetas(ahorro = actual.metas.ahorro, deseos = actual.metas.deseos, necesidades = actual.metas.necesidades),
                    perfil = PerfilPresupuestoPersonalizado.Perfil.personalizado,
                    diaCorte = dia,
                    ingresoDeclarado = ingreso,
                ),
            )
        }
        if (response.code() == 401) throw rejection(response, sentToken)
        return response.bodyOrThrow("PUT /api/perfil/presupuesto").toGuardado()
    }

    private fun PerfilPresupuestoResponse.toGuardado() = PresupuestoGuardado(
        perfil = perfil.toPredefinido(),
        metas = MetasPresupuesto(necesidades = metas.necesidades, deseos = metas.deseos, ahorro = metas.ahorro),
        diaCorte = diaCorte,
        ingresoDeclarado = ingresoDeclarado?.let { Money.pesos(it) ?: throw IngestaMapper.malformed("amount $it") },
    )

    private suspend fun guardarPresupuesto(body: PerfilPresupuestoPredefinido): PerfilPredefinido? {
        val sentToken = tokenProvider.token()
        val response = presupuesto.apiPerfilPresupuestoPut(body)
        if (response.code() == 401) throw rejection(response, sentToken)
        return response.bodyOrThrow("PUT /api/perfil/presupuesto").perfil.toPredefinido()
    }

    override suspend fun logout() {
        val response = api.apiAuthLogoutPost()
        // Public endpoint: its only 401 is the client key.
        if (response.code() == 401) throw rejectedKey(response)
        if (!response.isSuccessful) throw ApiException(response.code())
    }

    override suspend fun signOutEverywhere() {
        val sentToken = tokenProvider.token()
        val response = api.apiSesionesDelete()
        if (response.code() == 401) throw rejection(response, sentToken)
        if (!response.isSuccessful) throw ApiException(response.code())
    }

    override suspend fun deleteAccount(confirmacion: String) {
        val sentToken = tokenProvider.token()
        val response = cuenta.apiCuentaDelete(ApiCuentaDeleteRequest(confirmacion = confirmacion))
        when (response.code()) {
            400 -> throw if (errorCode(response) == "CONFIRMACION_INVALIDA") ConfirmationRejectedException() else ApiException(400)
            401 -> throw rejection(response, sentToken)
        }
        if (!response.isSuccessful) throw ApiException(response.code())
    }

    override suspend fun resumen(periodo: Periodo?): ResumenMes {
        val sentToken = tokenProvider.token()
        val response = api.apiResumenGet(periodo?.apiValue)
        if (response.code() == 401) throw rejection(response, sentToken)
        return ResumenMapper.map(response.bodyOrThrow("GET /api/resumen"))
    }

    override suspend fun lectura(periodo: Periodo?): LecturaMes {
        val sentToken = tokenProvider.token()
        val response = api.apiResumenLecturaGet(periodo?.apiValue)
        if (response.code() == 401) throw rejection(response, sentToken)
        return LecturaMapper.map(response.bodyOrThrow("GET /api/resumen/lectura"))
    }

    override suspend fun periodos(): List<Periodo> {
        val sentToken = tokenProvider.token()
        val response = api.apiPeriodosGet()
        if (response.code() == 401) throw rejection(response, sentToken)
        return response.bodyOrThrow("GET /api/periodos").periodos.map(ResumenMapper::periodo)
    }

    override suspend fun previewIngesta(file: CartolaFile, password: String?): CartolaPreview {
        val sentToken = tokenProvider.token()
        val part = filePart(file)
        val response = api.apiIngestasPreviewPost(part, password = password?.takeIf { it.isNotEmpty() })
        ingestaFailure(response, sentToken)?.let { throw it }
        return IngestaMapper.preview(response.bodyOrThrow("POST /api/ingestas/preview"))
    }

    override suspend fun commitIngesta(file: CartolaFile, password: String?, edits: List<CartolaEdit>): CartolaCommitResult {
        val sentToken = tokenProvider.token()
        val part = filePart(file)
        val response = api.apiIngestasCommitPost(
            part,
            edits = IngestaMapper.editsJson(edits),
            password = password?.takeIf { it.isNotEmpty() },
        )
        ingestaFailure(response, sentToken)?.let { throw it }
        val result = response.bodyOrThrow("POST /api/ingestas/commit")
        return CartolaCommitResult(
            ingestaId = result.ingestaId,
            totalTransacciones = result.totalTransacciones,
            duplicadosOmitidos = result.duplicadosOmitidos,
        )
    }

    override suspend fun categorias(): CatalogoCategorias {
        val sentToken = tokenProvider.token()
        val response = api.apiCategoriasGet()
        if (response.code() == 401) throw rejection(response, sentToken)
        return IngestaMapper.catalog(response.bodyOrThrow("GET /api/categorias"))
    }

    override suspend fun crearCategoria(nueva: NuevaCategoria): CategoriaCatalogo {
        val sentToken = tokenProvider.token()
        val patron = nueva.patron?.trim().orEmpty()
        val response = api.apiCategoriasPost(
            ApiCategoriasPostRequest(
                bucket = nueva.bucket.apiName,
                nombre = nueva.nombre,
                icono = nueva.icono,
                // The simplest match type; the form never sends a priority.
                patrones = if (patron.isEmpty()) null else listOf(ApiCategoriasPostRequestPatronesInner("CONTAINS", patron)),
            ),
        )
        when (response.code()) {
            400, 409 -> throw categoriaFailure(response)
            401 -> throw rejection(response, sentToken)
        }
        val created = response.bodyOrThrow("POST /api/categorias")
        return IngestaMapper.category(created) ?: throw IngestaMapper.malformed("bucket ${created.bucket}")
    }

    override suspend fun exportarMovimientos(): ByteArray {
        val sentToken = tokenProvider.token()
        val response = export.apiMovimientosExportarGet()
        if (response.code() == 401) throw rejection(response, sentToken)
        // The bytes as they came: the generated `Response<String>` would drop the BOM (see MovimientosExportApi).
        return response.bodyOrThrow("GET /api/movimientos/exportar").bytes()
    }

    override suspend fun consentimientos(): Consentimientos {
        val sentToken = tokenProvider.token()
        val response = api.apiConsentimientosGet()
        if (response.code() == 401) throw rejection(response, sentToken)
        val list = response.bodyOrThrow("GET /api/consentimientos").consentimientos
        return Consentimientos(
            cartolasVigente = list.any {
                it.tipo == ApiConsentimientosGet200ResponseConsentimientosInner.Tipo.cartolas && it.revocadoEn == null
            },
        )
    }

    override suspend fun aceptarConsentimientoCartolas() {
        val sentToken = tokenProvider.token()
        val response = api.apiConsentimientosPost(
            ApiConsentimientosPostRequest(tipo = ApiConsentimientosPostRequest.Tipo.cartolas, version = LegalDocuments.VERSION),
        )
        if (response.code() == 401) throw rejection(response, sentToken)
        if (!response.isSuccessful) throw ApiException(response.code())
    }

    override suspend fun enviarRespuestaTeSirvio(sirvio: Boolean) {
        val sentToken = tokenProvider.token()
        val respuesta = if (sirvio) ApiEventosPostRequestEventosInnerPropiedades.Respuesta.si else ApiEventosPostRequestEventosInnerPropiedades.Respuesta.no
        val event = ApiEventosPostRequestEventosInner(
            nombre = ApiEventosPostRequestEventosInner.Nombre.respuesta_te_sirvio,
            ocurridoEn = OffsetDateTime.now(),
            propiedades = ApiEventosPostRequestEventosInnerPropiedades(respuesta),
        )
        val response = api.apiEventosPost(ApiEventosPostRequest(listOf(event)))
        if (response.code() == 401) throw rejection(response, sentToken)
        if (!response.isSuccessful) throw ApiException(response.code())
    }

    override suspend fun revocarConsentimientoCartolas() {
        val sentToken = tokenProvider.token()
        val response = api.apiConsentimientosTipoDelete(DefaultApi.TipoApiConsentimientosTipoDelete.cartolas.value)
        if (response.code() == 401) throw rejection(response, sentToken)
        if (!response.isSuccessful) throw ApiException(response.code())
    }

    override suspend fun cartolasSubidas(): List<CartolaSubida> {
        val sentToken = tokenProvider.token()
        val response = api.apiIngestasGet()
        if (response.code() == 401) throw rejection(response, sentToken)
        return CartolasSubidasMapper.map(response.bodyOrThrow("GET /api/ingestas"))
    }

    override suspend fun cartolaDetalle(id: String): CartolaDetalle {
        val sentToken = tokenProvider.token()
        val response = api.apiIngestasIdGet(id)
        when (response.code()) {
            401 -> throw rejection(response, sentToken)
            404 -> throw CartolaNotFoundException()
        }
        return CartolasSubidasMapper.detalle(response.bodyOrThrow("GET /api/ingestas/{id}"))
    }

    override suspend fun eliminarCartola(id: String) {
        val sentToken = tokenProvider.token()
        val response = api.apiIngestasIdDelete(id)
        when (response.code()) {
            401 -> throw rejection(response, sentToken)
            404 -> throw CartolaNotFoundException()
        }
        if (!response.isSuccessful) throw ApiException(response.code())
    }

    override suspend fun bucketDetalle(bucket: Bucket, periodo: Periodo): BucketDetalle {
        val sentToken = tokenProvider.token()
        val response = api.apiBucketsBucketDetalleGet(bucket.apiName, periodo.apiValue)
        // 400 means a bucket or month the app built itself is wrong: a bug, not a user error.
        if (response.code() == 401) throw rejection(response, sentToken)
        return BucketDetalleMapper.detalle(response.bodyOrThrow("GET /api/buckets/{bucket}/detalle"))
    }

    override suspend fun traspasosSugeridos(periodo: Periodo?): TraspasosSugeridos {
        val sentToken = tokenProvider.token()
        val response = api.apiTraspasosSugeridosGet(periodo?.apiValue)
        if (response.code() == 401) throw rejection(response, sentToken)
        return TraspasosMapper.map(response.bodyOrThrow("GET /api/traspasos/sugeridos"))
    }

    override suspend fun confirmarTraspaso(cargoId: String, abonoId: String): String {
        val sentToken = tokenProvider.token()
        val response = api.apiTraspasosPost(TraspasoParRequest(abonoId = abonoId, cargoId = cargoId))
        throwTraspasoRefusal(response, sentToken)
        return response.bodyOrThrow("POST /api/traspasos").id
    }

    override suspend fun deshacerTraspaso(id: String) {
        val sentToken = tokenProvider.token()
        val response = api.apiTraspasosIdDelete(id)
        throwTraspasoRefusal(response, sentToken)
        if (!response.isSuccessful) throw ApiException(response.code())
    }

    override suspend fun descartarTraspaso(cargoId: String, abonoId: String) {
        val sentToken = tokenProvider.token()
        val response = api.apiTraspasosDescartadosPost(TraspasoParRequest(abonoId = abonoId, cargoId = cargoId))
        throwTraspasoRefusal(response, sentToken)
        if (!response.isSuccessful) throw ApiException(response.code())
    }

    /** The statuses the transfer endpoints name; anything else is the caller's [ApiException]. */
    private fun throwTraspasoRefusal(response: Response<*>, sentToken: String?) {
        when (response.code()) {
            400 -> throw TraspasoException.NoLongerValid()
            401 -> throw rejection(response, sentToken)
            404 -> throw TraspasoException.NotFound()
            409 -> throw TraspasoException.AlreadyConfirmed()
        }
    }

    override suspend fun ingresosMes(periodo: Periodo): IngresosMes {
        val sentToken = tokenProvider.token()
        val response = api.apiIngresosMesGet(periodo.apiValue)
        if (response.code() == 401) throw rejection(response, sentToken)
        return IngresosMapper.map(response.bodyOrThrow("GET /api/ingresos/mes"), periodo)
    }

    override suspend fun reclasificar(transaccionId: String, categoriaId: String, aplicarAParecidos: Periodo?): Reclasificacion {
        val sentToken = tokenProvider.token()
        val response = api.apiTransaccionesIdCategoriaPatch(
            transaccionId,
            ApiTransaccionesIdCategoriaPatchRequest(
                categoriaId = categoriaId,
                aplicarAParecidos = aplicarAParecidos?.let { ApiTransaccionesIdCategoriaPatchRequestAplicarAParecidos(it.apiValue) },
            ),
        )
        when (response.code()) {
            // The 400 has no documented body; the app only applies a suggestion the API made, so
            // the one it can provoke is a category deleted meanwhile.
            400 -> throw ReclasificarException.CategoryNotFound()
            401 -> throw rejection(response, sentToken)
            404 -> throw ReclasificarException.MovementNotFound()
        }
        val body = response.bodyOrThrow("PATCH /api/transacciones/{id}/categoria")
        return Reclasificacion(
            categoriaId = body.categoria.id,
            categoriaNombre = body.categoria.nombre,
            bucket = BucketDetalleMapper.bucket(body.bucket),
            movidos = body.movidos,
        )
    }

    override suspend fun ignorarMovimiento(transaccionId: String, ignorado: Boolean): Boolean {
        val sentToken = tokenProvider.token()
        val response = api.apiTransaccionesIdIgnoradoPatch(transaccionId, TransaccionesIgnoradoRequest(ignorado = ignorado))
        when (response.code()) {
            401 -> throw rejection(response, sentToken)
            404 -> throw ReclasificarException.MovementNotFound()
        }
        return response.bodyOrThrow("PATCH /api/transacciones/{id}/ignorado").ignorado
    }

    override suspend fun registrarMovimientoManual(movimiento: NuevoMovimientoManual) {
        val sentToken = tokenProvider.token()
        val fecha = movimiento.fecha.toString()
        val monto = movimiento.monto.toString()
        val response = when (movimiento) {
            is NuevoMovimientoManual.Gasto -> manual.registrarGasto(
                ApiMovimientosPostRequestAnyOf1(
                    bucket = ApiMovimientosPostRequestAnyOf1.Bucket.valueOf(movimiento.categoria.bucket.apiName),
                    categoriaId = movimiento.categoria.id,
                    descripcion = movimiento.descripcion,
                    fecha = fecha,
                    monto = monto,
                    tipo = ApiMovimientosPostRequestAnyOf1.Tipo.Gasto,
                ),
            )
            is NuevoMovimientoManual.Ingreso -> manual.registrarIngreso(
                ApiMovimientosPostRequestAnyOf(
                    descripcion = movimiento.descripcion,
                    fecha = fecha,
                    monto = monto,
                    tipo = ApiMovimientosPostRequestAnyOf.Tipo.Ingreso,
                ),
            )
        }
        when (response.code()) {
            400 -> throw MovimientoManualException.Rechazado(errorCode(response))
            401 -> throw rejection(response, sentToken)
            403 -> throw if (errorCode(response) == "PLAN_PLUS_REQUERIDO") MovimientoManualException.PlusRequerido() else ApiException(403)
        }
        response.bodyOrThrow("POST /api/movimientos")
    }

    override suspend fun eliminarMovimientoManual(id: String) {
        val sentToken = tokenProvider.token()
        val response = api.apiMovimientosIdDelete(id)
        when (response.code()) {
            401 -> throw rejection(response, sentToken)
            404 -> throw ReclasificarException.MovementNotFound()
        }
        if (!response.isSuccessful) throw ApiException(response.code())
    }

    override suspend fun parecidos(transaccionId: String, categoriaId: String, periodo: Periodo): Parecidos {
        val sentToken = tokenProvider.token()
        val response = api.apiTransaccionesIdParecidosGet(transaccionId, categoriaId, periodo.apiValue)
        when (response.code()) {
            401 -> throw rejection(response, sentToken)
            404 -> throw if (errorCode(response) == "TRANSACCION_NO_ENCONTRADA") {
                ReclasificarException.MovementNotFound()
            } else {
                ReclasificarException.CategoryNotFound()
            }
        }
        val body = response.bodyOrThrow("GET /api/transacciones/{id}/parecidos")
        return Parecidos(patron = body.patron, total = body.total, existente = body.existente?.let(BucketDetalleMapper::existente))
    }

    override suspend fun actualizarCategoria(id: String, cambios: CategoriaCambios): CategoriaCatalogo {
        val sentToken = tokenProvider.token()
        val response = api.apiCategoriasIdPatch(
            id,
            ApiCategoriasIdPatchRequest(bucket = cambios.bucket?.apiName, icono = cambios.icono, nombre = cambios.nombre),
        )
        when (response.code()) {
            400, 409 -> throw categoriaFailure(response)
            401 -> throw rejection(response, sentToken)
            403 -> throw CategoriaException.IsInternal()
            // Whatever its code, the category is not there.
            404 -> throw CategoriaException.NotFound()
        }
        val updated = response.bodyOrThrow("PATCH /api/categorias/{id}")
        return IngestaMapper.category(updated) ?: throw IngestaMapper.malformed("bucket ${updated.bucket}")
    }

    override suspend fun eliminarCategoria(id: String) {
        val sentToken = tokenProvider.token()
        val response = api.apiCategoriasIdDelete(id)
        when (response.code()) {
            401 -> throw rejection(response, sentToken)
            403 -> throw CategoriaException.IsInternal()
            404 -> throw CategoriaException.NotFound()
        }
        if (!response.isSuccessful) throw ApiException(response.code())
    }

    override suspend fun crearPatron(categoriaId: String, patron: String, moverDelPeriodo: Periodo?): PatronCreado {
        val sentToken = tokenProvider.token()
        val response = api.apiPatronesPost(
            ApiPatronesPostRequest(
                categoriaId = categoriaId,
                matchType = "CONTAINS",
                patron = patron,
                moverDelPeriodo = moverDelPeriodo?.apiValue,
            ),
        )
        when (response.code()) {
            400, 404, 409 -> throw patronFailure(response)
            401 -> throw rejection(response, sentToken)
            // 403: «Desconocido» accepts no patterns (CLA-18); 503: the catalog could not be read
            // to move the month. The server explains both.
            403, 503 -> throw PatronException.Rejected(errorBody(response)?.message.orEmpty())
        }
        val body = response.bodyOrThrow("POST /api/patrones")
        return PatronCreado(PatronCategoria(id = body.id, patron = body.patron, matchType = body.matchType), movidos = body.movidos)
    }

    override suspend fun vistaPreviaPatron(categoriaId: String, patron: String): VistaPreviaPatron {
        val sentToken = tokenProvider.token()
        val response = api.apiPatronesVistaPreviaPost(ApiPatronesVistaPreviaPostRequest(categoriaId = categoriaId, patron = patron))
        when (response.code()) {
            400, 404 -> throw patronFailure(response)
            401 -> throw rejection(response, sentToken)
            403 -> throw PatronException.Rejected(errorBody(response)?.message.orEmpty())
        }
        return BucketDetalleMapper.vistaPrevia(response.bodyOrThrow("POST /api/patrones/vista-previa"))
    }

    override suspend fun actualizarPatron(id: String, cambios: PatronCambios): PatronCategoria {
        val sentToken = tokenProvider.token()
        val response = api.apiPatronesIdPatch(id, ApiPatronesIdPatchRequest(categoriaId = cambios.categoriaId, patron = cambios.patron))
        when (response.code()) {
            400, 404, 409 -> throw patronFailure(response)
            401 -> throw rejection(response, sentToken)
            // CLA-18: moving it into «Desconocido»; the server explains why.
            403 -> throw PatronException.Rejected(errorBody(response)?.message.orEmpty())
        }
        return pattern(response.bodyOrThrow("PATCH /api/patrones/{id}"))
    }

    override suspend fun eliminarPatron(id: String) {
        val sentToken = tokenProvider.token()
        val response = api.apiPatronesIdDelete(id)
        when (response.code()) {
            401 -> throw rejection(response, sentToken)
            404 -> throw PatronException.PatternNotFound()
        }
        if (!response.isSuccessful) throw ApiException(response.code())
    }

    private fun pattern(wire: PatronResponse) = PatronCategoria(id = wire.id, patron = wire.patron, matchType = wire.matchType)

    /** One case per `code` the pattern endpoints name; anything else keeps the server's message. */
    private fun patronFailure(response: Response<*>): Exception {
        val error = errorBody(response) ?: return ApiException(response.code())
        return when (error.code) {
            "PATRON_INVALIDO" -> PatronException.InvalidPattern()
            "MATCH_TYPE_INVALIDO" -> PatronException.InvalidMatchType()
            "REGEX_INVALIDA" -> PatronException.InvalidRegex()
            "PRIORIDAD_INVALIDA" -> PatronException.InvalidPriority()
            // CLA-17: the 409 names the holder when it can; an unknown bucket keeps the plain case.
            "PATRON_DUPLICADO" -> error.existente?.let { PatronException.DuplicateOf(it) } ?: PatronException.Duplicate()
            "CATEGORIA_NO_ENCONTRADA" -> PatronException.CategoryNotFound()
            "PATRON_NO_ENCONTRADO" -> PatronException.PatternNotFound()
            else -> PatronException.Rejected(error.message.orEmpty())
        }
    }

    /**
     * The staged copy is ours alone: if it cannot be read it is gone, and only choosing the file
     * again helps, so this must not look like a retryable network error.
     */
    private fun filePart(file: CartolaFile): MultipartBody.Part {
        val bytes = try {
            file.file.readBytes()
        } catch (_: IOException) {
            throw IngestaException.FileUnreadable()
        }
        return MultipartBody.Part.createFormData("file", file.filename, bytes.toRequestBody(octetStream))
    }

    /** Both upload endpoints answer the same errors. `null` when the response is a success. */
    private fun ingestaFailure(response: Response<*>, sentToken: String?): Exception? {
        if (response.isSuccessful) return null
        if (response.code() == 401) return rejection(response, sentToken)
        val error = errorBody(response)
        return when (response.code()) {
            400 -> when (error?.code) {
                "PDF_PROTEGIDO" -> IngestaException.PasswordRequired()
                "PDF_PASSWORD_INCORRECTA" -> IngestaException.PasswordIncorrect()
                "SIN_MOVIMIENTOS" -> IngestaException.NoMovements()
                "PDF_ESCANEADO" -> IngestaException.ScannedPdf()
                "BANCO_NO_RECONOCIDO" -> IngestaException.UnknownBank()
                "CARTOLA_TARJETA_NO_SOPORTADA" -> IngestaException.CreditCardStatement()
                else -> IngestaException.Rejected(error?.message?.takeIf { it.isNotEmpty() })
            }
            409 -> if (error?.code == "CONSENTIMIENTO_CARTOLAS_REQUERIDO") IngestaException.ConsentRequired() else IngestaException.CatalogIncomplete()
            500 -> IngestaException.ServerFailure()
            503 -> IngestaException.CatalogUnavailable()
            else -> ApiException(response.code())
        }
    }

    /** One case per `code` of `CatalogoErrorResponse`; anything else keeps the server's message. */
    private fun categoriaFailure(response: Response<*>): Exception {
        val error = errorBody(response)
        val code = error?.code ?: return ApiException(response.code())
        return when (code) {
            "NOMBRE_INVALIDO" -> CategoriaException.InvalidName()
            "BUCKET_NO_ASIGNABLE" -> CategoriaException.BucketNotAssignable()
            "ICONO_INVALIDO" -> CategoriaException.InvalidIcon()
            "PATRON_INVALIDO" -> CategoriaException.InvalidPattern(error.indice)
            "MATCH_TYPE_INVALIDO" -> CategoriaException.InvalidMatchType(error.indice)
            "REGEX_INVALIDA" -> CategoriaException.InvalidRegex(error.indice)
            "NOMBRE_DUPLICADO" -> CategoriaException.DuplicateName()
            "PATRON_DUPLICADO" -> CategoriaException.DuplicatePattern(error.indice)
            else -> CategoriaException.Rejected(error.message.orEmpty())
        }
    }

    /**
     * Every authenticated endpoint funnels its 401 through here, so the expired-session
     * notification lives in exactly one place.
     */
    private fun rejection(response: Response<*>, sentToken: String?): Exception = when (errorCode(response)) {
        "SESION_INVALIDA" -> {
            sentToken?.let(onSessionExpired)
            SessionExpiredException()
        }
        "API_KEY_INVALIDA" -> ApiKeyRejectedException()
        else -> ApiException(401)
    }

    /** A failed sign-in is never "session expired": there is no session yet. */
    private fun toSession(response: Response<AuthLoginResponse>, providerSwitchedOff404: Boolean): Session {
        when (response.code()) {
            401 -> throw when (errorCode(response)) {
                "API_KEY_INVALIDA" -> ApiKeyRejectedException()
                "CREDENCIALES_INVALIDAS" -> InvalidCredentialsException()
                else -> ApiException(401)
            }
            404 -> if (providerSwitchedOff404) throw SignInUnavailableException()
            429 -> throw RateLimitedException()
        }
        return session(response.bodyOrThrow("sign-in"), isAnonymous = false)
    }

    private fun session(login: AuthLoginResponse, isAnonymous: Boolean): Session {
        val expiresAt = try {
            Instant.parse(login.expiresAt)
        } catch (e: DateTimeParseException) {
            throw SerializationException("expiresAt is not an ISO 8601 instant", e)
        }
        return Session(token = login.token, userId = login.userId, expiresAt = expiresAt, isAnonymous = isAnonymous)
    }

    private fun rejectedKey(response: Response<*>): Exception =
        if (errorCode(response) == "API_KEY_INVALIDA") ApiKeyRejectedException() else ApiException(401)

    private fun <T> Response<T>.bodyOrThrow(what: String): T {
        if (!isSuccessful) throw ApiException(code())
        return body() ?: throw SerializationException("Empty body for $what")
    }

    private fun errorCode(response: Response<*>): String? = errorBody(response)?.code

    /**
     * The fields of an error body the app reads. Each one is read on its own, so an unexpected
     * shape in one never hides another. The body can be read once per response.
     */
    private fun errorBody(response: Response<*>): ErrorBody? {
        val obj = try {
            response.errorBody()?.string()?.let { errorJson.parseToJsonElement(it).jsonObject }
        } catch (_: SerializationException) {
            null
        } catch (_: IllegalArgumentException) {
            null
        } ?: return null
        return ErrorBody(
            code = obj.text("code"),
            message = obj.text("message"),
            indice = (obj["indice"] as? JsonPrimitive)?.intOrNull,
            existente = (obj["existente"] as? JsonObject)?.existente(),
        )
    }

    /** `null` when any field is missing or the bucket is unknown: the plain duplicate case. */
    private fun JsonObject.existente(): PatronExistente? {
        val bucket = text("bucket")?.let(Bucket::fromApi) ?: return null
        return PatronExistente(
            patronId = text("patronId") ?: return null,
            categoriaId = text("categoriaId") ?: return null,
            categoria = text("categoria") ?: return null,
            bucket = bucket,
        )
    }

    private fun JsonObject.text(key: String): String? = (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private class ErrorBody(val code: String?, val message: String?, val indice: Int?, val existente: PatronExistente? = null)

    private companion object {
        val errorJson = Json { ignoreUnknownKeys = true }
        val octetStream = "application/octet-stream".toMediaType()
    }
}
