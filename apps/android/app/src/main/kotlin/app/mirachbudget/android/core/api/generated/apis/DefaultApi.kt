package app.mirachbudget.android.core.api.generated.apis

import app.mirachbudget.android.core.api.generated.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

import app.mirachbudget.android.core.api.generated.models.ApiAuthAnonimoPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiAuthAppleTokenPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiAuthGoogleTokenPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiAuthLoginPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiCategoriasIdPatchRequest
import app.mirachbudget.android.core.api.generated.models.ApiCategoriasPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiConsentimientosGet200Response
import app.mirachbudget.android.core.api.generated.models.ApiConsentimientosGet200ResponseConsentimientosInner
import app.mirachbudget.android.core.api.generated.models.ApiConsentimientosPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiCuentaDeleteRequest
import app.mirachbudget.android.core.api.generated.models.ApiCuentaFusionarPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiCuentaVincularApplePostRequest
import app.mirachbudget.android.core.api.generated.models.ApiCuentaVincularGooglePostRequest
import app.mirachbudget.android.core.api.generated.models.ApiEventosPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiKeyUnauthorizedResponse
import app.mirachbudget.android.core.api.generated.models.ApiMovimientosPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiPatronesIdPatchRequest
import app.mirachbudget.android.core.api.generated.models.ApiPatronesPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiPatronesVistaPreviaPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiPerfilGoogleDesvincularPostRequest
import app.mirachbudget.android.core.api.generated.models.ApiPerfilPasswordPatchRequest
import app.mirachbudget.android.core.api.generated.models.ApiPerfilPatchRequest
import app.mirachbudget.android.core.api.generated.models.ApiTransaccionesIdCategoriaPatchRequest
import app.mirachbudget.android.core.api.generated.models.AuthCapabilitiesResponse
import app.mirachbudget.android.core.api.generated.models.AuthLoginResponse
import app.mirachbudget.android.core.api.generated.models.AuthMeResponse
import app.mirachbudget.android.core.api.generated.models.BodyInvalidoResponse
import app.mirachbudget.android.core.api.generated.models.BucketDetalleMesResponse
import app.mirachbudget.android.core.api.generated.models.CatalogoErrorResponse
import app.mirachbudget.android.core.api.generated.models.CatalogoProhibidoErrorResponse
import app.mirachbudget.android.core.api.generated.models.CatalogoResponse
import app.mirachbudget.android.core.api.generated.models.CategoriaResponse
import app.mirachbudget.android.core.api.generated.models.CommitIngestaResponse
import app.mirachbudget.android.core.api.generated.models.ConfigResponse
import app.mirachbudget.android.core.api.generated.models.CredentialsUnauthorizedResponse
import app.mirachbudget.android.core.api.generated.models.CuentaErrorResponse
import app.mirachbudget.android.core.api.generated.models.CuentaFusionarResponse
import app.mirachbudget.android.core.api.generated.models.DetalleBucketResponse
import app.mirachbudget.android.core.api.generated.models.FusionRechazadaResponse
import app.mirachbudget.android.core.api.generated.models.IdentidadInvalidaResponse
import app.mirachbudget.android.core.api.generated.models.IngestaCatalogoIncompletoResponse
import app.mirachbudget.android.core.api.generated.models.IngestaCatalogoNoDisponibleResponse
import app.mirachbudget.android.core.api.generated.models.IngestaDetalleResponse
import app.mirachbudget.android.core.api.generated.models.IngestaErrorResponse
import app.mirachbudget.android.core.api.generated.models.IngestasListResponse
import app.mirachbudget.android.core.api.generated.models.IngresosMesResponse
import app.mirachbudget.android.core.api.generated.models.LecturaMesResponse
import app.mirachbudget.android.core.api.generated.models.MovimientoManualErrorResponse
import app.mirachbudget.android.core.api.generated.models.MovimientosMesResponse
import app.mirachbudget.android.core.api.generated.models.PatronCreateResponse
import app.mirachbudget.android.core.api.generated.models.PatronResponse
import app.mirachbudget.android.core.api.generated.models.PatronVistaPreviaResponse
import app.mirachbudget.android.core.api.generated.models.PerfilErrorResponse
import app.mirachbudget.android.core.api.generated.models.PerfilPresupuestoResponse
import app.mirachbudget.android.core.api.generated.models.PerfilPresupuestoUpdateRequest
import app.mirachbudget.android.core.api.generated.models.PeriodosResponse
import app.mirachbudget.android.core.api.generated.models.PlanPlusRequeridoErrorResponse
import app.mirachbudget.android.core.api.generated.models.PlanResponse
import app.mirachbudget.android.core.api.generated.models.PreviewIngestaResponse
import app.mirachbudget.android.core.api.generated.models.ReevaluarCategoriasResponse
import app.mirachbudget.android.core.api.generated.models.RegistrarMovimientoManualResponse
import app.mirachbudget.android.core.api.generated.models.ResumenAnualResponse
import app.mirachbudget.android.core.api.generated.models.ResumenMesResponse
import app.mirachbudget.android.core.api.generated.models.SemaforoDetalleResponse
import app.mirachbudget.android.core.api.generated.models.ServerErrorResponse
import app.mirachbudget.android.core.api.generated.models.ServicioNoDisponibleResponse
import app.mirachbudget.android.core.api.generated.models.SesionesErrorResponse
import app.mirachbudget.android.core.api.generated.models.TerminosNoAceptadosResponse
import app.mirachbudget.android.core.api.generated.models.TransaccionesCategoriaResponse
import app.mirachbudget.android.core.api.generated.models.TransaccionesIgnoradoRequest
import app.mirachbudget.android.core.api.generated.models.TransaccionesIgnoradoResponse
import app.mirachbudget.android.core.api.generated.models.TransaccionesParecidosResponse
import app.mirachbudget.android.core.api.generated.models.TraspasoCreadoResponse
import app.mirachbudget.android.core.api.generated.models.TraspasoParRequest
import app.mirachbudget.android.core.api.generated.models.TraspasosSugeridosResponse
import app.mirachbudget.android.core.api.generated.models.UnauthorizedResponse
import app.mirachbudget.android.core.api.generated.models.VersionResponse
import app.mirachbudget.android.core.api.generated.models.VinculacionRechazadaResponse
import app.mirachbudget.android.core.api.generated.models.VincularGoogleResponse

import okhttp3.MultipartBody

interface DefaultApi {
    /**
     * POST api/auth/anonimo
     * Create an anonymous account
     * Public endpoint (requires x-api-key only, session-public — no prior session needed) that creates an account with no Apple or Google identity, no email and no password, with its own copy of the classification catalog, and answers a session exactly like the sign-in endpoints. The app calls it once, when the person accepts the terms and chooses to continue without an account, and stores the token: an anonymous account cannot sign in again, so losing the token loses the data. Its session lasts 365 days and every use extends it (at most one write per day). &#x60;versionTerminos&#x60; and &#x60;versionPrivacidad&#x60; follow the sign-up rule of the token endpoints: stored with the account in the same transaction; both or neither; required when CONSENTS_REQUIRED is on. Every request counts against this endpoint&#39;s own IP budget and a successful sign-up never releases it. The account can later be linked with POST /api/cuenta/vincular/apple or /google. No Set-Cookie.
     * Responses:
     *  - 200: Account created — identical shape to POST /api/auth/login.
     *  - 400: The accepted versions are missing while required, incomplete or malformed (TERMINOS_NO_ACEPTADOS). Nothing was created.
     *  - 401: Missing or invalid `x-api-key` (`code` API_KEY_INVALIDA).
     *  - 429: Rate-limited: too many sign-ups from this IP.
     *  - 503: An internal dependency failed (SERVICIO_NO_DISPONIBLE). Retryable.
     *
     * @param apiAuthAnonimoPostRequest  (optional)
     * @return [AuthLoginResponse]
     */
    @POST("api/auth/anonimo")
    suspend fun apiAuthAnonimoPost(@Body apiAuthAnonimoPostRequest: ApiAuthAnonimoPostRequest? = null): Response<AuthLoginResponse>

    /**
     * POST api/auth/apple/token
     * Authenticate with a native Apple identity token (mobile)
     * Public endpoint (requires x-api-key only, session-public — no prior session needed) that verifies an Apple identity token (RS256 signature against Apple&#39;s JWKS, iss, aud &#x3D; the app&#39;s bundle ID, exp) and its nonce: the app sends the RAW nonce and passes its SHA-256 (hex) to Apple; the server hashes the raw value and compares it with the token&#39;s nonce claim. The identity is the token&#39;s &#x60;sub&#x60;, never the email: an existing user is matched by appleSub; otherwise a VERIFIED, non-private-relay email may link to an existing account (unless that account already has a different appleSub); otherwise a new passwordless account is created (signup-on-first-login). Apple delivers the email and the name only on the FIRST authorization and only if the app requested the email scope — the name travels in &#x60;nombre&#x60; (it is not in the token); a NEW user arriving without an email is rejected. The 200 body is identical for login and signup and never reveals which one happened. Every failure cause — well-formed JSON with an invalid body, invalid/expired/wrong-audience token, nonce mismatch, unverified or missing email, an email linked to a different appleSub, or a lost creation race — produces the identical 401 body used by POST /api/auth/login (anti-enumeration). No Set-Cookie: mobile uses Bearer + SecureStore. A successful login of a PRE-EXISTING user releases this endpoint&#39;s own IP rate-limit budget; a successful signup never does. 404 when APPLE_BUNDLE_ID is not configured. A syntactically malformed JSON body never reaches the handler: the shared body parser rejects it and the shared error handler answers 400 BODY_INVALIDO, not this 401. If Apple cannot be reached or an internal dependency fails, the answer is 503 SERVICIO_NO_DISPONIBLE: that says nothing about the credential and is retryable. A signup with malformed or incomplete &#x60;versionTerminos&#x60;/&#x60;versionPrivacidad&#x60;, or with neither of them while CONSENTS_REQUIRED is on, takes that same 401 and creates nothing; an existing account never needs them.
     * Responses:
     *  - 200: Authentication succeeded — identical shape to POST /api/auth/login.
     *  - 400: Syntactically malformed JSON (BODY_INVALIDO).
     *  - 401: Missing or invalid `x-api-key` (`code` API_KEY_INVALIDA), or the credential check failed (`code` CREDENCIALES_INVALIDAS — one generic code for every cause, never echoes the credential).
     *  - 404: Sign in with Apple is not active — APPLE_BUNDLE_ID is not configured.
     *  - 429: Rate-limited: too many attempts from this IP (own budget, distinct from the other auth endpoints).
     *  - 503: The identity could not be checked: the provider is unreachable or an internal dependency failed (SERVICIO_NO_DISPONIBLE). Retryable.
     *
     * @param apiAuthAppleTokenPostRequest  (optional)
     * @return [AuthLoginResponse]
     */
    @POST("api/auth/apple/token")
    suspend fun apiAuthAppleTokenPost(@Body apiAuthAppleTokenPostRequest: ApiAuthAppleTokenPostRequest? = null): Response<AuthLoginResponse>

    /**
     * GET api/auth/capabilities
     * Discover which login methods (Google web/mobile, Apple) are active
     * Public endpoint (requires x-api-key only, session-public — no prior session needed), always mounted regardless of whether GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET (web) or GOOGLE_CLIENT_ID_ANDROID/GOOGLE_CLIENT_ID_IOS (mobile) are configured (AC-10). Each client reads its own field (googleLoginEnabled or googleLoginMobileEnabled) before rendering its own Google-login affordance; appleLoginEnabled reports whether APPLE_BUNDLE_ID is configured (Sign in with Apple).
     * Responses:
     *  - 200: Current activation state of Google and Apple login.
     *  - 401: Missing or invalid `x-api-key` (`code` API_KEY_INVALIDA).
     *
     * @return [AuthCapabilitiesResponse]
     */
    @GET("api/auth/capabilities")
    suspend fun apiAuthCapabilitiesGet(): Response<AuthCapabilitiesResponse>

    /**
     * GET api/auth/google/callback
     * Complete Google sign-in
     * Public endpoint (requires x-api-key only, session-public) — Google&#39;s redirect target after consent. Validates &#x60;state&#x60; against the &#x60;md_oauth&#x60; cookie and the &#x60;id_token&#x60; (signature/iss/aud/exp/nonce) before any identity resolution (AUTH-12), then resolves the identity — matching an existing user by googleSub or email, or CREATING a new passwordless account on first verified login (signup-on-first-login, ADR-041) — and issues a session equivalent to password login (AUTH-13). Every failure cause — bad state, bad token, unverified email, a lost account-creation race, an unexpected infra fault — produces the identical 302 redirect (AUTH-15): this contract intentionally does not distinguish them, including whether the session belongs to a pre-existing or a just-created account. DUAL MODE (US-041, VINC041-02/03): when &#x60;md_oauth&#x60; carries a signed &#x60;link&#x60; marker (set by POST /api/perfil/google/vincular), this same endpoint completes an EXPLICIT LINK instead of a login/signup — it binds a Google identity to the CALLER&#39;s own account, issues NO new session, never creates an account, and redirects to &#x60;/configuracion?google&#x3D;vinculado&#x60; on success or &#x60;/configuracion?google&#x3D;error&#x60; on a modelled failure. A &#x60;link&#x60; marker that fails its integrity check rejects the WHOLE callback to the generic &#x60;/login?error&#x3D;google&#x60; — it never falls back to the login/signup path.
     * Responses:
     *  - 302: Success: sets `md_session` and redirects to \"/\". Failure (any cause): redirects to \"/login?error=google\" with no session — see AUTH-15.
     *  - 401: Missing or invalid `x-api-key` (`code` API_KEY_INVALIDA).
     *  - 403: Rejected: request is not a top-level navigation (same Fetch-Metadata guard as initiate, design §3).
     *  - 404: Google login is not active — GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET are not both configured (AUTH-16).
     *  - 429: Rate-limited: too many Google login attempts from this IP (budget shared with initiate, design §6.4).
     *
     * @return [Unit]
     */
    @GET("api/auth/google/callback")
    suspend fun apiAuthGoogleCallbackGet(): Response<Unit>

    /**
     * GET api/auth/google
     * Start Google sign-in
     * Public endpoint (requires x-api-key only, session-public) that starts the OIDC Authorization Code + PKCE round trip with Google (AUTH-11). Must be reached via a true top-level browser navigation — see AUTH-17. Sets the short-lived &#x60;md_oauth&#x60; cookie (state/nonce/PKCE) and redirects to Google. 404 when Google login is not active (AUTH-16) — see GET /api/auth/capabilities.
     * Responses:
     *  - 302: Redirects to Google's OAuth 2.0 authorization endpoint.
     *  - 401: Missing or invalid `x-api-key` (`code` API_KEY_INVALIDA).
     *  - 403: Rejected: request is not a top-level navigation (anti-embed Fetch-Metadata guard).
     *  - 404: Google login is not active — GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET are not both configured (AUTH-16).
     *  - 429: Rate-limited: too many Google login attempts from this IP (budget shared with the callback, design §6.4).
     *
     * @return [Unit]
     */
    @GET("api/auth/google")
    suspend fun apiAuthGoogleGet(): Response<Unit>

    /**
     * POST api/auth/google/token
     * Authenticate with a native Google id_token (mobile)
     * Public endpoint (requires x-api-key only, session-public — no prior session needed) that verifies a device-obtained Google id_token (AUTH-19) and resolves the identity — matching an existing user by googleSub or email, or CREATING a new passwordless account on first verified login (signup-on-first-login, ADR-041, same use case as the web callback) — issuing a session identical in shape to POST /api/auth/login (AUTH-20) for BOTH outcomes; the response never reveals whether the account is pre-existing or just-created. Every failure cause — invalid/expired/wrong-audience token, unverified email, an email already linked to a different googleSub, or a lost account-creation race — produces the identical 401 body used by POST /api/auth/login (AUTH-21, anti-enumeration); a well-formed JSON body with an invalid shape takes that same 401, while a syntactically malformed JSON body never reaches the handler (the shared body parser rejects it and the shared error handler answers 400 BODY_INVALIDO). If Google cannot be reached or an internal dependency fails, the answer is 503 SERVICIO_NO_DISPONIBLE: that says nothing about the credential and is retryable. No Set-Cookie: mobile uses Bearer + SecureStore. A successful login of a PRE-EXISTING user releases this endpoint&#39;s own IP rate-limit budget; a successful SIGNUP never does (mass-signup defense, ADR-041 Consecuencias) — the budget still caps the rate of new accounts from a single IP. 404 when neither GOOGLE_CLIENT_ID_ANDROID nor GOOGLE_CLIENT_ID_IOS is configured (AUTH-22) — independent of GET /api/auth/google&#39;s activation gate. A signup with malformed or incomplete &#x60;versionTerminos&#x60;/&#x60;versionPrivacidad&#x60;, or with neither of them while CONSENTS_REQUIRED is on, takes that same 401 and creates nothing; an existing account never needs them.
     * Responses:
     *  - 200: Authentication succeeded — identical shape to POST /api/auth/login.
     *  - 400: Syntactically malformed JSON (BODY_INVALIDO).
     *  - 401: Missing or invalid `x-api-key` (`code` API_KEY_INVALIDA), or the credential check failed (`code` CREDENCIALES_INVALIDAS — one generic code for every cause, never echoes the credential).
     *  - 404: Google login mobile is not active — neither GOOGLE_CLIENT_ID_ANDROID nor GOOGLE_CLIENT_ID_IOS is configured (AUTH-22).
     *  - 429: Rate-limited: too many attempts from this IP (own budget, distinct from /auth/login and GET /api/auth/google, design §6.4).
     *  - 503: The identity could not be checked: the provider is unreachable or an internal dependency failed (SERVICIO_NO_DISPONIBLE). Retryable.
     *
     * @param apiAuthGoogleTokenPostRequest  (optional)
     * @return [AuthLoginResponse]
     */
    @POST("api/auth/google/token")
    suspend fun apiAuthGoogleTokenPost(@Body apiAuthGoogleTokenPostRequest: ApiAuthGoogleTokenPostRequest? = null): Response<AuthLoginResponse>

    /**
     * POST api/auth/login
     * Authenticate with email and password
     * Public endpoint (requires x-api-key only, session-public — no prior session needed) that authenticates a user and returns a session token (AUTH-01). Sets the &#x60;md_session&#x60; cookie (Set-Cookie) in addition to the JSON body.
     * Responses:
     *  - 200: Authentication succeeded.
     *  - 401: Missing or invalid `x-api-key` (`code` API_KEY_INVALIDA), or the credential check failed (`code` CREDENCIALES_INVALIDAS — one generic code for every cause, never echoes the credential).
     *  - 429: Rate-limited: too many failed login attempts from this IP/email combination.
     *
     * @param apiAuthLoginPostRequest  (optional)
     * @return [AuthLoginResponse]
     */
    @POST("api/auth/login")
    suspend fun apiAuthLoginPost(@Body apiAuthLoginPostRequest: ApiAuthLoginPostRequest? = null): Response<AuthLoginResponse>

    /**
     * POST api/auth/logout
     * End the current session
     * Public endpoint (requires x-api-key only, session-public) that invalidates the current session token (if any) and clears the &#x60;md_session&#x60; cookie. Always succeeds — an already missing or invalid token does not produce an error.
     * Responses:
     *  - 204: Session ended (or was already absent). No response body.
     *  - 401: Missing or invalid `x-api-key` (`code` API_KEY_INVALIDA).
     *
     * @return [Unit]
     */
    @POST("api/auth/logout")
    suspend fun apiAuthLogoutPost(): Response<Unit>

    /**
     * GET api/auth/me
     * Current session identity
     * Authenticated endpoint returning the identity of the current session (AUTH-09). Requires x-api-key + a valid session.
     * Responses:
     *  - 200: Identity of the authenticated session.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *
     * @return [AuthMeResponse]
     */
    @GET("api/auth/me")
    suspend fun apiAuthMeGet(): Response<AuthMeResponse>

    /**
     * GET api/buckets/{bucket}/detalle
     * Bucket detail grouped by category for a month
     * Authenticated sibling detail endpoint to GET /api/buckets/{bucket} (US-051): returns the month×bucket detail GROUPED by category — a header with totals and % vs meta, and category groups carrying ALL their transactions (BigInt-safe strings, no account PII per MBD-08). Accepts only the three spend buckets (Necesidades, Deseos, Ahorro); Ingreso is out of scope (US-052) and rejected with a scrubbed 400. Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation, ISO-01/ISO-02). Ordering: &#x60;grupos&#x60; by &#x60;subtotal&#x60; descending, ties by category name (es-CL), with the synthetic \&quot;Sin categoría\&quot; group always last; within a group, &#x60;transacciones&#x60; by amount (&#x60;monto&#x60;) descending, then &#x60;fecha&#x60; ascending, then &#x60;id&#x60; ascending.
     * Responses:
     *  - 200: Month×bucket detail grouped by category for the resolved period (MBD-01/02/03/05/08).
     *  - 400: Invalid bucket (outside the 4-bucket allowlist, e.g. Ingresos) or invalid periodo — both domain-level (BucketInvalidoError / PeriodoInvalidoError), scrubbed messages.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and the month asked for is before the months it sees (the latest month with movements and the ones before it, up to `planGratis.mesesVisibles` of `GET /api/config`). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written; the data stays stored and Plus sees it.
     *
     * @param bucket Bucket name (raw path param). Validated against the domain enum by the use case, not this schema.
     * @param periodo Month period, format YYYY-MM (e.g. 2026-07). Absent defaults to the latest month with at least one transaction for this user, falling back to the current month when the user has none (issue #747). Format is validated by the domain, not this schema. (optional)
     * @return [BucketDetalleMesResponse]
     */
    @GET("api/buckets/{bucket}/detalle")
    suspend fun apiBucketsBucketDetalleGet(@Path("bucket") bucket: kotlin.String, @Query("periodo") periodo: kotlin.String? = null): Response<BucketDetalleMesResponse>

    /**
     * GET api/buckets/{bucket}
     * Bucket drill-down
     * Authenticated endpoint returning the transaction detail for a single spend bucket (US-017). Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation). Ordering: transactions by amount descending, then &#x60;fecha&#x60; ascending, then &#x60;id&#x60; ascending.
     * Responses:
     *  - 200: Bucket detail for the resolved period.
     *  - 400: Invalid bucket (unrecognized value) or invalid periodo — both domain-level (BucketInvalidoError / PeriodoInvalidoError).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and the month asked for is before the months it sees (the latest month with movements and the ones before it, up to `planGratis.mesesVisibles` of `GET /api/config`). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written; the data stays stored and Plus sees it.
     *
     * @param bucket Bucket name (raw path param). Validated against the domain enum by the use case, not this schema.
     * @param periodo Month period, format YYYY-MM (e.g. 2026-07). Absent defaults to the latest month with at least one transaction for this user, falling back to the current month when the user has none (issue #747). Format is validated by the domain, not this schema. (optional)
     * @return [DetalleBucketResponse]
     */
    @GET("api/buckets/{bucket}")
    suspend fun apiBucketsBucketGet(@Path("bucket") bucket: kotlin.String, @Query("periodo") periodo: kotlin.String? = null): Response<DetalleBucketResponse>

    /**
     * GET api/categorias
     * List the caller&#39;s category catalog
     * Authenticated endpoint returning the caller&#39;s own categories with their nested classification patterns and an all-history &#x60;transaccionesCount&#x60; per category — the caller-scoped impact preview for a destructive delete (US-038, CAT038-02; US-039, CAT039-01). Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation). Ordering: categories by &#x60;nombre&#x60; ascending (es-CL collation, independent of the database), ties by &#x60;id&#x60; ascending; each category&#39;s nested &#x60;patrones&#x60; by &#x60;prioridad&#x60; ascending, then &#x60;patron&#x60;, then &#x60;id&#x60;.
     * Responses:
     *  - 200: The caller's full catalog.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *
     * @return [CatalogoResponse]
     */
    @GET("api/categorias")
    suspend fun apiCategoriasGet(): Response<CatalogoResponse>

    /**
     * DELETE api/categorias/{id}
     * Delete a category
     * Authenticated endpoint that deletes a category and cascades its patterns, atomically (US-038, CAT038-04 as modified by US-039). The delete always succeeds for a category owned by the caller, whether it is referenced by transactions or not. Every Transaccion that referenced the deleted category survives with categoriaId: null and its original bucketId unchanged — no money moves between buckets. Requires x-api-key + a valid session.
     * Responses:
     *  - 204: Category (and its patterns) deleted. No response body.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: Or the account is on the free plan: managing categories and patterns is Plus (CLA-09), `code` PLAN_PLUS_REQUERIDO, checked before anything else. The category is a protected system category (`esInterna: true`, the per-bucket \"Desconocido\"): it cannot be renamed, re-bucketed or deleted. `code` CATEGORIA_INTERNA.
     *  - 404: Anti-enumeration: the category does not exist or does not belong to the authenticated user.
     *
     * @param id 
     * @return [Unit]
     */
    @DELETE("api/categorias/{id}")
    suspend fun apiCategoriasIdDelete(@Path("id") id: kotlin.String): Response<Unit>

    /**
     * PATCH api/categorias/{id}
     * Rename and/or re-bucket a category
     * Authenticated endpoint that partially updates a category (US-038, CAT038-03). At least one of &#x60;nombre&#x60;/&#x60;bucket&#x60; MUST be present. When &#x60;bucket&#x60; actually changes, every historical Transaccion pointing at the category is re-stamped atomically. Requires x-api-key + a valid session.
     * Responses:
     *  - 200: Category updated.
     *  - 400: Invalid nombre/bucket, an empty body, or a malformed request body.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: Or the account is on the free plan: managing categories and patterns is Plus (CLA-09), `code` PLAN_PLUS_REQUERIDO, checked before anything else. The category is a protected system category (`esInterna: true`, the per-bucket \"Desconocido\"): it cannot be renamed, re-bucketed or deleted. `code` CATEGORIA_INTERNA.
     *  - 404: Anti-enumeration: the category does not exist or does not belong to the authenticated user.
     *  - 409: A category with that nombre already exists for this user (case-insensitive).
     *
     * @param id 
     * @param apiCategoriasIdPatchRequest  (optional)
     * @return [CategoriaResponse]
     */
    @PATCH("api/categorias/{id}")
    suspend fun apiCategoriasIdPatch(@Path("id") id: kotlin.String, @Body apiCategoriasIdPatchRequest: ApiCategoriasIdPatchRequest? = null): Response<CategoriaResponse>

    /**
     * POST api/categorias
     * Create a category
     * Authenticated endpoint that creates a category owned by the caller (US-038, CAT038-01), optionally with its classification patrones created atomically in the same call (CAT038-10/11) — when &#x60;patrones&#x60; is omitted or empty, the contract is byte-identical to the pre-existing behavior. Requires x-api-key + a valid session.
     * Responses:
     *  - 201: Category created, with its created patrones (if any) nested.
     *  - 400: Invalid nombre/bucket, a malformed request body, or a nested patrón that failed validation (CAT038-11) — in the latter case the body carries `indice`, the zero-based position of the offending entry within the submitted `patrones` array.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and this function is Plus (PLA-01). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written.
     *  - 409: A category with that nombre already exists for this user (case-insensitive), or a nested patrón collides with one already owned by the caller or with another entry in the same submitted `patrones` array (CAT038-11) — the latter case carries `indice`.
     *
     * @param apiCategoriasPostRequest  (optional)
     * @return [CategoriaResponse]
     */
    @POST("api/categorias")
    suspend fun apiCategoriasPost(@Body apiCategoriasPostRequest: ApiCategoriasPostRequest? = null): Response<CategoriaResponse>

    /**
     * GET api/config
     * Remote app configuration (minimum version, free plan, flags)
     * Public endpoint (requires x-api-key only, session-public — no prior session needed). Returns the minimum supported app version per platform, the free plan limits and the feature flags, all taken from the API configuration so they change without shipping a new app. When X-App-Platform and X-App-Version are valid, actualizacionRequerida says whether the installed version is below the minimum (the app then asks the user to update); otherwise it is null.
     * Responses:
     *  - 200: Current remote configuration.
     *  - 401: Missing or invalid `x-api-key` (`code` API_KEY_INVALIDA).
     *
     * @param xAppVersion Installed app version, MAJOR.MINOR.PATCH (compared numerically: 1.10.0 &gt; 1.9.0). (optional)
     * @param xAppPlatform Platform of the calling app: ios or android, case-insensitive. Any other value is ignored. (optional)
     * @return [ConfigResponse]
     */
    @GET("api/config")
    suspend fun apiConfigGet(@Header("x-app-version") xAppVersion: kotlin.String? = null, @Header("x-app-platform") xAppPlatform: kotlin.String? = null): Response<ConfigResponse>

    /**
     * GET api/consentimientos
     * List the current user&#39;s consents
     * Authenticated endpoint that returns the caller&#39;s consents (issue #112, AUTH-03, PRI-02, PRI-06): terms, privacy and statement processing, each with its version and dates. A row with &#x60;revocadoEn&#x60; null is in force. Requires x-api-key + a valid session.
     * Responses:
     *  - 200: The caller's consents.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *
     * @return [ApiConsentimientosGet200Response]
     */
    @GET("api/consentimientos")
    suspend fun apiConsentimientosGet(): Response<ApiConsentimientosGet200Response>

    /**
     * POST api/consentimientos
     * Accept a consent
     * Authenticated endpoint that records an acceptance (issue #112, PRI-02). Accepting the version already in force changes nothing and returns that row; another version revokes it and adds a new one, so the history is kept. Requires x-api-key + a valid session.
     * Responses:
     *  - 201: The consent in force.
     *  - 400: Malformed body (BODY_INVALIDO) or a version with an invalid format (VERSION_CONSENTIMIENTO_INVALIDA).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *
     * @param apiConsentimientosPostRequest  (optional)
     * @return [ApiConsentimientosGet200ResponseConsentimientosInner]
     */
    @POST("api/consentimientos")
    suspend fun apiConsentimientosPost(@Body apiConsentimientosPostRequest: ApiConsentimientosPostRequest? = null): Response<ApiConsentimientosGet200ResponseConsentimientosInner>


    /**
    * enum for parameter tipo
    */
    @Serializable
    enum class TipoApiConsentimientosTipoDelete(val value: kotlin.String) {
        @SerialName(value = "terminos") terminos("terminos"),
        @SerialName(value = "privacidad") privacidad("privacidad"),
        @SerialName(value = "cartolas") cartolas("cartolas")
    }

    /**
     * DELETE api/consentimientos/{tipo}
     * Revoke a consent
     * Authenticated endpoint that revokes the consent in force of a type (issue #112, PRI-06); the row stays as history. Revoking &#x60;cartolas&#x60; blocks new imports when CONSENTS_REQUIRED is on. Idempotent: with nothing in force it still returns 204. Requires x-api-key + a valid session.
     * Responses:
     *  - 204: Revoked. No body.
     *  - 400: Unknown type (TIPO_CONSENTIMIENTO_INVALIDO).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *
     * @param tipo What is being revoked.
     * @return [Unit]
     */
    @DELETE("api/consentimientos/{tipo}")
    suspend fun apiConsentimientosTipoDelete(@Path("tipo") tipo: kotlin.String): Response<Unit>

    /**
     * DELETE api/cuenta
     * Delete the current account and all its data
     * Authenticated endpoint that permanently deletes the CALLER&#39;s account in one transaction: every session (all devices), transaction, ingestion, classification pattern, category, bank account and the user itself. Requires x-api-key + a valid session and the explicit body confirmation \&quot;ELIMINAR\&quot; (a valid session alone is not enough). Irreversible. External identity tokens are revoked best-effort first; a revocation failure never blocks the deletion. The session cookie is cleared on success; a repeated call with the now-deleted session answers 401.
     * Responses:
     *  - 204: Account and data deleted. No response body.
     *  - 400: Missing or wrong confirmation (code CONFIRMACION_INVALIDA). Nothing was deleted.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *
     * @param apiCuentaDeleteRequest  (optional)
     * @return [Unit]
     */
    @DELETE("api/cuenta")
    suspend fun apiCuentaDelete(@Body apiCuentaDeleteRequest: ApiCuentaDeleteRequest? = null): Response<Unit>

    /**
     * POST api/cuenta/fusionar
     * Merge an anonymous account into the caller account
     * Authenticated endpoint that merges the data of an ANONYMOUS account (ADR-013) into the CALLER&#39;s account (ADR-014). The destination is always the session user; the origin is the account that owns &#x60;tokenOrigen&#x60;, its session token, which proves the caller owns it. Everything happens in one database transaction: all or nothing. Bank accounts with the same bank, type and account number are united (the others are moved); movements of a united account that the caller already has are dropped with the ingest duplicate rule and counted in &#x60;duplicadosOmitidos&#x60;, the rest move keeping their category and bucket; categories with the same bucket and name are replaced by the caller ones, the others move with their patterns; patterns whose text the caller already has are dropped. The caller keeps its own name, email, budget profile, goals, cut day, declared income and consents; a caller without a declared income takes the origin&#39;s (#338). The origin sessions and the origin user are deleted: the merge is irreversible, and a second call with the same token answers 409 ORIGEN_INVALIDO. A bad origin token is deliberately never a 401, because the session itself is still valid. Additive endpoint: no existing contract changes.
     * Responses:
     *  - 200: Merged. The counts of what moved and what was dropped.
     *  - 400: Missing or malformed body (BODY_INVALIDO). Nothing was written.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 409: The origin token is unknown or expired, its account is not anonymous or it is the caller own account (ORIGEN_INVALIDO); or the caller is itself anonymous (DESTINO_ANONIMO). Nothing was written.
     *  - 429: Rate-limited: too many attempts from this IP.
     *  - 503: An internal dependency failed (SERVICIO_NO_DISPONIBLE). The transaction rolled back and nothing was written. Retryable.
     *
     * @param apiCuentaFusionarPostRequest  (optional)
     * @return [CuentaFusionarResponse]
     */
    @POST("api/cuenta/fusionar")
    suspend fun apiCuentaFusionarPost(@Body apiCuentaFusionarPostRequest: ApiCuentaFusionarPostRequest? = null): Response<CuentaFusionarResponse>

    /**
     * POST api/cuenta/vincular/apple
     * Link the anonymous account to Sign in with Apple
     * Authenticated endpoint that turns the CALLER&#39;s anonymous account (ADR-013) into an ordinary one by attaching a verified identity; no data is moved. The user is always the session user. On success the current session is revoked and a new ordinary session is returned: replace the stored token with it. If the identity already owns another account — by its &#x60;sub&#x60;, or by a verified email that is not an Apple private relay — the answer is 409 CUENTA_YA_EXISTE and nothing is written: the anonymous data stays untouched, and the app may offer to sign in to that account. A caller that already has a sign-in method gets 409 CUENTA_NO_ANONIMA. A token that does not verify is 400 IDENTIDAD_INVALIDA, deliberately not 401, because the session itself is still valid. The body is the one of POST /api/auth/apple/token without the terms versions; the nonce is checked the same way, and &#x60;authorizationCode&#x60; is exchanged best-effort so the Apple token can be revoked when the account is deleted. 404 when APPLE_BUNDLE_ID is not configured.
     * Responses:
     *  - 200: Linked. A new session — identical shape to POST /api/auth/login.
     *  - 400: Malformed or incomplete body (BODY_INVALIDO), or a token that did not verify (IDENTIDAD_INVALIDA).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 404: Sign in with Apple is not active — APPLE_BUNDLE_ID is not configured.
     *  - 409: The identity already owns another account (CUENTA_YA_EXISTE) or the caller is not anonymous (CUENTA_NO_ANONIMA). Nothing was written.
     *  - 429: Rate-limited: too many attempts from this IP.
     *  - 503: The identity could not be checked: the provider is unreachable or an internal dependency failed (SERVICIO_NO_DISPONIBLE). Retryable.
     *
     * @param apiCuentaVincularApplePostRequest  (optional)
     * @return [AuthLoginResponse]
     */
    @POST("api/cuenta/vincular/apple")
    suspend fun apiCuentaVincularApplePost(@Body apiCuentaVincularApplePostRequest: ApiCuentaVincularApplePostRequest? = null): Response<AuthLoginResponse>

    /**
     * POST api/cuenta/vincular/google
     * Link the anonymous account to Google
     * Authenticated endpoint that turns the CALLER&#39;s anonymous account (ADR-013) into an ordinary one by attaching a verified identity; no data is moved. The user is always the session user. On success the current session is revoked and a new ordinary session is returned: replace the stored token with it. If the identity already owns another account — by its &#x60;sub&#x60;, or by a verified email that is not an Apple private relay — the answer is 409 CUENTA_YA_EXISTE and nothing is written: the anonymous data stays untouched, and the app may offer to sign in to that account. A caller that already has a sign-in method gets 409 CUENTA_NO_ANONIMA. A token that does not verify is 400 IDENTIDAD_INVALIDA, deliberately not 401, because the session itself is still valid. The body carries the Google ID token of the native sign-in, verified like in POST /api/auth/google/token. 404 when no mobile Google client ID is configured.
     * Responses:
     *  - 200: Linked. A new session — identical shape to POST /api/auth/login.
     *  - 400: Malformed or incomplete body (BODY_INVALIDO), or a token that did not verify (IDENTIDAD_INVALIDA).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 404: Google sign-in for the native apps is not active — no mobile client ID is configured.
     *  - 409: The identity already owns another account (CUENTA_YA_EXISTE) or the caller is not anonymous (CUENTA_NO_ANONIMA). Nothing was written.
     *  - 429: Rate-limited: too many attempts from this IP.
     *  - 503: The identity could not be checked: the provider is unreachable or an internal dependency failed (SERVICIO_NO_DISPONIBLE). Retryable.
     *
     * @param apiCuentaVincularGooglePostRequest  (optional)
     * @return [AuthLoginResponse]
     */
    @POST("api/cuenta/vincular/google")
    suspend fun apiCuentaVincularGooglePost(@Body apiCuentaVincularGooglePostRequest: ApiCuentaVincularGooglePostRequest? = null): Response<AuthLoginResponse>

    /**
     * POST api/eventos
     * Record product events
     * Authenticated endpoint that stores a batch of product events (ADR-011 §2). The names come from a closed list and each event is validated against its own schema: properties only take values from closed lists, never amounts, descriptions, emails or free text. The platform and version come from the x-app-platform and x-app-version headers. The batch is stored whole or not at all. Requires x-api-key + a valid session.
     * Responses:
     *  - 204: The batch was stored.
     *  - 400: Malformed body, an unknown event, a property outside its closed list or more than 50 events (BODY_INVALIDO).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *
     * @param apiEventosPostRequest  (optional)
     * @return [Unit]
     */
    @POST("api/eventos")
    suspend fun apiEventosPost(@Body apiEventosPostRequest: ApiEventosPostRequest? = null): Response<Unit>

    /**
     * POST api/ingestas/commit
     * Commit a bank statement import with optional edits overlay (US-057)
     * Authenticated endpoint — the second step of the preview → commit flow. Re-parses the same file, deduplicates against the calling user&#39;s history, applies the optional classification overlay (&#x60;edits&#x60; JSON text field, ≤256 KB), auto-classifies remaining rows, and persists atomically. New duplicates found at commit time are omitted and counted in &#x60;duplicadosOmitidos&#x60; (commit never aborts on duplicates, CA-03). Absent/empty &#x60;edits&#x60; ⇒ pure auto-classify. Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation). Overlay errors (malformed edits, out-of-range rowIndex, cross-tenant categoriaId) return 400 and persist nothing (D-03/D-04/D-10).
     * Responses:
     *  - 201: Import committed and persisted. Response carries per-row bucket + categoriaId.
     *  - 400: Invalid request or file. `code` PDF_PROTEGIDO: the PDF is encrypted and no `password` was sent; PDF_PASSWORD_INCORRECTA: the `password` does not unlock it; SIN_MOVIMIENTOS: the file is valid but holds zero movements; PDF_ESCANEADO: the PDF has no text layer; BANCO_NO_RECONOCIDO: the file does not match any supported bank; CARTOLA_TARJETA_NO_SOPORTADA: the file is a credit card statement, which is not read, and nothing is stored; PDF_EXCEDE_LIMITE: the PDF has more than 50 pages or takes more than 10 seconds to read. Every other cause (missing `file` field, disallowed extension, invalid structure/normalization, unreadable PDF, invalid date range, file over 10 MB) carries `message` only, no `code`. Also the overlay errors, `message` only: malformed `edits` (EdicionesInvalidasError), out-of-range `rowIndex` (RowIndexFueraDeRangoError), cross-tenant `categoriaId` (CategoriaFueraDeCatalogoError), `edits` over 256 KB. Nothing is persisted. Amounts are scrubbed from every error message (ADR-013).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and the statement is from a bank outside its first banks (IMP-24, `planGratis.bancosMaximos` of GET /api/config). `code` PLAN_PLUS_REQUERIDO. Nothing was persisted and no failed import was recorded: the app offers one of the banks of the account, or the plans.
     *  - 409: The category catalog is available but incomplete (CatalogoIncompletoError): the default \"Desconocido\" category of a bucket is missing. `code` CATALOGO_INCOMPLETO. Permanent — the file is fine, the account state is not; retrying the same request does not help. Or, when CONSENTS_REQUIRED is on, the user has no statement consent in force: `code` CONSENTIMIENTO_CARTOLAS_REQUERIDO, and the file was not read.
     *  - 500: Infrastructure fault (DB) — ensure, dedup or persist failure (PersistenciaFallidaError). Body is `{ message }` without `code`. Retryable.
     *  - 503: The classification catalog is unreachable (`code` CATALOGO_NO_DISPONIBLE, issue #778 slice 5a) — transient, distinct from the permanent 409. Fail-closed: nothing is persisted (D-10); retrying later may succeed.
     *
     * @param file Bank statement file (.xlsx or .pdf). Extension/bank-format validation is a domain rule (ExtensionNoPermitidaError / BancoNoReconocidoError), not this schema.
     * @param edits JSON text field carrying the edit overlay: Array&lt;{ rowIndex: number, categoriaId: string | null }&gt;. Absent or empty ⇒ empty overlay (pure auto-classify commit). Max 256 KB, enforced by multer limits.fieldSize (D-02). (optional)
     * @param password Optional password to unlock an encrypted PDF statement (design.md D-08). Absent or empty ⇒ file is treated as unprotected (byte-identical to pre-change behavior). (optional)
     * @return [CommitIngestaResponse]
     */
    @Multipart
    @POST("api/ingestas/commit")
    suspend fun apiIngestasCommitPost(@Part file: MultipartBody.Part, @Part("edits") edits: kotlin.String? = null, @Part("password") password: kotlin.String? = null): Response<CommitIngestaResponse>

    /**
     * GET api/ingestas
     * List ingestas
     * Authenticated endpoint returning the per-user ingesta history (US-004/US-018). Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation). Ordering: newest first — &#x60;fecha&#x60; (when the ingesta was created) descending, ties by &#x60;id&#x60; descending.
     * Responses:
     *  - 200: Ingesta list for the authenticated user.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *
     * @return [IngestasListResponse]
     */
    @GET("api/ingestas")
    suspend fun apiIngestasGet(): Response<IngestasListResponse>

    /**
     * DELETE api/ingestas/{id}
     * Delete an ingesta
     * Authenticated endpoint that cascade-deletes an ingesta and its transactions (US-018, ING-01/ING-02). Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).
     * Responses:
     *  - 204: Ingesta deleted. No response body.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 404: Anti-enumeration: the ingesta does not exist or does not belong to the authenticated user.
     *
     * @param id Ingesta id (raw path param). Existence/ownership is checked by the use case, not this schema.
     * @return [Unit]
     */
    @DELETE("api/ingestas/{id}")
    suspend fun apiIngestasIdDelete(@Path("id") id: kotlin.String): Response<Unit>

    /**
     * GET api/ingestas/{id}
     * One ingesta with its movements
     * Authenticated endpoint returning one ingesta of the user, a summary of what it brought in and its movements (#143, IMP-09/IMP-22), so the user can see what a delete would remove. A FALLIDA ingesta answers with no movements. Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).
     * Responses:
     *  - 200: The ingesta, its summary and its movements.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 404: Anti-enumeration: the ingesta does not exist or does not belong to the authenticated user.
     *
     * @param id Ingesta id (raw path param). Existence/ownership is checked by the use case, not this schema.
     * @return [IngestaDetalleResponse]
     */
    @GET("api/ingestas/{id}")
    suspend fun apiIngestasIdGet(@Path("id") id: kotlin.String): Response<IngestaDetalleResponse>

    /**
     * POST api/ingestas/preview
     * Preview a bank statement (dry run, US-057)
     * Authenticated endpoint that detects the bank, validates structure, deduplicates and auto-classifies a bank statement WITHOUT persisting anything (US-057). CANONICAL response: &#x60;resumen&#x60; + &#x60;filas&#x60; (ALL rows, no sample cap, with per-row dedup status &#x60;esDuplicado&#x60; and classification &#x60;sugerido&#x60;). DEPRECATED fields (removal tracked by US-061): &#x60;estructura&#x60; (mirror of &#x60;resumen.totalFilas&#x60;) and &#x60;muestra&#x60; (first 50 rows in the old 4-field shape) — kept for shipped clients (deployed mobile APK) and clients pending migration. Requires x-api-key + a valid session; dedup is scoped to the calling user (RNF-SEC-006).
     * Responses:
     *  - 200: Preview sample computed (not persisted).
     *  - 400: Invalid request or file. `code` PDF_PROTEGIDO: the PDF is encrypted and no `password` was sent; PDF_PASSWORD_INCORRECTA: the `password` does not unlock it; SIN_MOVIMIENTOS: the file is valid but holds zero movements; PDF_ESCANEADO: the PDF has no text layer; BANCO_NO_RECONOCIDO: the file does not match any supported bank; CARTOLA_TARJETA_NO_SOPORTADA: the file is a credit card statement, which is not read, and nothing is stored; PDF_EXCEDE_LIMITE: the PDF has more than 50 pages or takes more than 10 seconds to read. Every other cause (missing `file` field, disallowed extension, invalid structure/normalization, unreadable PDF, invalid date range, file over 10 MB) carries `message` only, no `code`. Also: a `password` longer than 500 characters (`message` only).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and the statement is from a bank outside its first banks (IMP-24, `planGratis.bancosMaximos` of GET /api/config). `code` PLAN_PLUS_REQUERIDO. Nothing was persisted and no failed import was recorded: the app offers one of the banks of the account, or the plans.
     *  - 409: The category catalog is available but incomplete (CatalogoIncompletoError): the default \"Desconocido\" category of a bucket is missing. `code` CATALOGO_INCOMPLETO. Permanent — the file is fine, the account state is not; retrying the same request does not help. Or, when CONSENTS_REQUIRED is on, the user has no statement consent in force: `code` CONSENTIMIENTO_CARTOLAS_REQUERIDO, and the file was not read.
     *  - 500: Defensive: PersistenciaFallidaError while reading the history for dedup — infrastructure fault. Body is `{ message }` without `code`.
     *  - 503: The classification catalog is unreachable (`code` CATALOGO_NO_DISPONIBLE, issue #778 slice 5a) — transient. Preview rejects rather than showing a degraded suggestion set the commit could never honor.
     *
     * @param file Bank statement file (.xlsx or .pdf). Extension/bank-format validation is a domain rule (ExtensionNoPermitidaError / BancoNoReconocidoError), not this schema.
     * @param password Optional password to unlock an encrypted PDF statement (design.md D-08). Absent or empty ⇒ file is treated as unprotected (byte-identical to pre-change behavior). (optional)
     * @return [PreviewIngestaResponse]
     */
    @Multipart
    @POST("api/ingestas/preview")
    suspend fun apiIngestasPreviewPost(@Part file: MultipartBody.Part, @Part("password") password: kotlin.String? = null): Response<PreviewIngestaResponse>

    /**
     * GET api/ingresos/mes
     * Monthly income list by origin (bank/Manual)
     * Authenticated sibling endpoint to GET /api/buckets/{bucket}/detalle (US-052): returns the monthly income detail — a header with the total Σ abono (BigInt-safe string) and count, and ALL transactions with their origin &#x3D; bank NAME verbatim (CA-02, MID-02) or \&quot;Manual\&quot;, never account PII (tipoCuenta/numeroCuenta, MID-06). Top-level path, NOT a buckets sub-resource: GET /api/buckets/Ingresos/detalle keeps rejecting Ingresos with its own scrubbed 400 (MBD-07, US-051). Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation, ISO-01/ISO-02). Ordering: &#x60;transacciones&#x60; by &#x60;fecha&#x60; ascending, ties by &#x60;id&#x60; ascending.
     * Responses:
     *  - 200: Monthly income list for the resolved period — exactly {total, conteo, transacciones} with origen = bank name verbatim or \"Manual\" (MID-01/02/03/05).
     *  - 400: Invalid periodo — malformed YYYY-MM value (domain-level, PeriodoMes VO → PeriodoInvalidoError, MID-04); the scrubbed message never echoes the raw input.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and the month asked for is before the months it sees (the latest month with movements and the ones before it, up to `planGratis.mesesVisibles` of `GET /api/config`). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written; the data stays stored and Plus sees it.
     *
     * @param periodo Month period, format YYYY-MM (e.g. 2026-07). Absent defaults to the latest month with at least one transaction for this user, falling back to the current month when the user has none (issue #747). Format is validated by the domain, not this schema. (optional)
     * @return [IngresosMesResponse]
     */
    @GET("api/ingresos/mes")
    suspend fun apiIngresosMesGet(@Query("periodo") periodo: kotlin.String? = null): Response<IngresosMesResponse>

    /**
     * GET api/movimientos/exportar
     * Export every movement as CSV
     * Authenticated endpoint (PRI-04). Returns every movement of the user as a CSV download, on every plan: no period and no free-plan window. UTF-8 with BOM, &#x60;;&#x60; as separator and CRLF line ends. Header row &#x60;Fecha;Descripción;Monto;Bloque;Categoría;Origen;Ignorado&#x60;: &#x60;Fecha&#x60; is &#x60;YYYY-MM-DD&#x60;; &#x60;Monto&#x60; is an integer of pesos, negative for a debit; &#x60;Bloque&#x60; is &#x60;Necesidades&#x60;, &#x60;Gustos&#x60;, &#x60;Ahorro&#x60; or &#x60;Ingreso&#x60;; &#x60;Categoría&#x60; may be empty; &#x60;Origen&#x60; is the bank or &#x60;Manual&#x60;; &#x60;Ignorado&#x60; is &#x60;Sí&#x60; or &#x60;No&#x60;. Ordered by date. A text field that starts like a spreadsheet formula is prefixed with &#x60;&#39;&#x60;. A user without movements gets only the header. The file name comes in &#x60;Content-Disposition&#x60; as &#x60;mirach-movimientos-YYYY-MM-DD.csv&#x60;. Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).
     * Responses:
     *  - 200: The CSV file.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *
     * @return [kotlin.String]
     */
    @GET("api/movimientos/exportar")
    suspend fun apiMovimientosExportarGet(): Response<kotlin.String>

    /**
     * GET api/movimientos
     * Monthly transaction list
     * Authenticated endpoint returning the consolidated monthly transaction list (US-014). Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation). Ordering: transactions by &#x60;fecha&#x60; ascending, ties by &#x60;id&#x60; ascending.
     * Responses:
     *  - 200: Monthly transaction list for the resolved period.
     *  - 400: Invalid periodo — either a transport-shape mismatch or a malformed YYYY-MM value (domain-level, PeriodoMes VO).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and the month asked for is before the months it sees (the latest month with movements and the ones before it, up to `planGratis.mesesVisibles` of `GET /api/config`). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written; the data stays stored and Plus sees it.
     *
     * @param periodo Month period, format YYYY-MM (e.g. 2026-07). Absent defaults to the latest month with at least one transaction for this user, falling back to the current month when the user has none (issue #747). Format is validated by the domain, not this schema. (optional)
     * @return [MovimientosMesResponse]
     */
    @GET("api/movimientos")
    suspend fun apiMovimientosGet(@Query("periodo") periodo: kotlin.String? = null): Response<MovimientosMesResponse>

    /**
     * DELETE api/movimientos/{id}
     * Delete a manual movement
     * Authenticated endpoint that deletes a Transaccion owned by the calling user with origen&#x3D;&#39;Manual&#39; (correccion-movimientos-manuales, ADR-040). Ingesta-born rows are never individually deletable — delete the whole ingesta instead (DELETE /api/ingestas/:id). Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).
     * Responses:
     *  - 204: Movement deleted. No response body.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 404: Anti-enumeration: the transaction does not exist, does not belong to the authenticated user, or is not origen='Manual' (ingesta-born rows collapse into this same response).
     *
     * @param id Transaccion id (raw path param). Existence/ownership/provenance is checked by the use case, not this schema.
     * @return [Unit]
     */
    @DELETE("api/movimientos/{id}")
    suspend fun apiMovimientosIdDelete(@Path("id") id: kotlin.String): Response<Unit>

    /**
     * POST api/movimientos
     * Register a manual movement (type-first: Ingreso or Gasto)
     * Authenticated endpoint that registers a single hand-typed movement with no cartola (US-058, D-12). Type-first: &#x60;tipo&#x3D;Ingreso&#x60; auto-classifies to {bucket&#x3D;Ingreso, categoriaId&#x3D;null}; &#x60;tipo&#x3D;Gasto&#x60; requires &#x60;bucket&#x60; ∈ {Necesidades, Deseos, Ahorro} and a &#x60;categoriaId&#x60; from the caller&#39;s own catalog. The Ingreso variant is strict (stray &#x60;bucket&#x60;/&#x60;categoriaId&#x60; ⇒ 400, Q3 resolution). &#x60;monto&#x60; is a BigInt-safe decimal string (JSON number ⇒ 400). &#x60;fecha&#x60; must be YYYY-MM-DD; domain enforces ≤ today (future ⇒ 400). A per-user sentinel Account (banco&#x3D;&#39;Manual&#39;) is created lazily (MAN-04). The persisted row has &#x60;ingestaId&#x3D;null&#x60;, &#x60;origen&#x3D;&#39;Manual&#39;&#x60;, and is immune to &#x60;DELETE /api/ingestas/:id&#x60; (SQL NULL-equality, CA-04). Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation, ISO-01/ISO-02).
     * Responses:
     *  - 201: Movement registered. Response carries id, fecha (ISO), descripcion (plaintext), cargo/abono (BigInt-safe strings), bucket, categoriaId, and origen=\"Manual\" (D-08/D-12). No DB read-back — values sourced from the in-memory VO.
     *  - 400: Shape mismatch (Zod: stray fields on Ingreso, missing bucket/categoriaId on Gasto, monto as JSON number, wrong fecha format) OR domain validation failure (MovimientoManualInvalidoError: FECHA_FUTURA, DESCRIPCION_VACIA/LARGA, MONTO_INVALIDO/OVERFLOW, SIN_MONTOS, MONTO_NEGATIVO) OR catalog cascade failure (CategoriaFueraDeCatalogoError, BucketCategoriaNoConcuerdaError). Amounts are scrubbed from every error message (ADR-013). Every 400 carries a stable `code` naming the cause (#157).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and the month asked for is before the months it sees (the latest month with movements and the ones before it, up to `planGratis.mesesVisibles` of `GET /api/config`). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written; the data stays stored and Plus sees it.
     *  - 500: Infrastructure fault — sentinel upsert, catalog load, or Transaccion.create failed (PersistenciaFallidaError). Retryable.
     *
     * @param apiMovimientosPostRequest  (optional)
     * @return [RegistrarMovimientoManualResponse]
     */
    @POST("api/movimientos")
    suspend fun apiMovimientosPost(@Body apiMovimientosPostRequest: ApiMovimientosPostRequest? = null): Response<RegistrarMovimientoManualResponse>

    /**
     * DELETE api/patrones/{id}
     * Delete a classification pattern
     * Authenticated endpoint that deletes a pattern (US-038, CAT038-05/07). Requires x-api-key + a valid session.
     * Responses:
     *  - 204: Pattern deleted. No response body.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and this function is Plus (PLA-01). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written.
     *  - 404: Anti-enumeration: the pattern does not exist or does not belong to the authenticated user.
     *
     * @param id 
     * @return [Unit]
     */
    @DELETE("api/patrones/{id}")
    suspend fun apiPatronesIdDelete(@Path("id") id: kotlin.String): Response<Unit>

    /**
     * PATCH api/patrones/{id}
     * Update a classification pattern
     * Authenticated endpoint that partially updates a pattern (US-038, CAT038-05). &#x60;categoriaId&#x60; moves the pattern to another of the caller&#39;s categories (CLA-17); it keeps its id and creation date. Moving a pattern does not move movements. Requires x-api-key + a valid session.
     * Responses:
     *  - 200: Pattern updated.
     *  - 400: Invalid patron/matchType/prioridad, an invalid REGEX, an empty body, or a malformed request body.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: Or the account is on the free plan: managing categories and patterns is Plus (CLA-09), `code` PLAN_PLUS_REQUERIDO, checked before anything else. The target categoriaId is a protected system category, which accepts no patterns (CLA-18). `code` CATEGORIA_INTERNA.
     *  - 404: Anti-enumeration: the pattern (`PATRON_NO_ENCONTRADO`) or the target categoriaId (`CATEGORIA_NO_ENCONTRADA`) does not exist or does not belong to the authenticated user.
     *  - 409: A pattern with that text already exists for this user (case- and accent-insensitive, CLA-17). `existente` names it with its category and bucket.
     *
     * @param id 
     * @param apiPatronesIdPatchRequest  (optional)
     * @return [PatronResponse]
     */
    @PATCH("api/patrones/{id}")
    suspend fun apiPatronesIdPatch(@Path("id") id: kotlin.String, @Body apiPatronesIdPatchRequest: ApiPatronesIdPatchRequest? = null): Response<PatronResponse>

    /**
     * POST api/patrones
     * Create a classification pattern
     * Authenticated endpoint that creates a classification pattern under one of the caller&#39;s own categories (US-038, CAT038-05/06). With &#x60;moverDelPeriodo&#x60; (CLA-15), saving the pattern and moving the coinciding movements of that financial month happen in one transaction: moved movements get the category and its bucket and stay pattern-classified; movements changed by hand never move. Without it nothing moves and &#x60;movidos&#x60; is 0. Requires x-api-key + a valid session.
     * Responses:
     *  - 201: Pattern created, with the count of moved movements.
     *  - 400: Invalid patron/matchType/prioridad, an invalid REGEX (write-time compile check), an invalid moverDelPeriodo (`PERIODO_INVALIDO`), or a malformed request body.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: Or the account is on the free plan: managing categories and patterns is Plus (CLA-09), `code` PLAN_PLUS_REQUERIDO, checked before anything else. The category is a protected system category (`esInterna: true`, the per-bucket \"Desconocido\"), which accepts no patterns (CLA-18). `code` CATEGORIA_INTERNA.
     *  - 404: Anti-enumeration: categoriaId does not exist or does not belong to the authenticated user.
     *  - 409: A pattern with that text already exists for this user (case- and accent-insensitive, CLA-17). `existente` names it with its category and bucket.
     *  - 503: With moverDelPeriodo: the classification catalog could not be read; nothing was saved. `code` CATALOGO_NO_DISPONIBLE.
     *
     * @param apiPatronesPostRequest  (optional)
     * @return [PatronCreateResponse]
     */
    @POST("api/patrones")
    suspend fun apiPatronesPost(@Body apiPatronesPostRequest: ApiPatronesPostRequest? = null): Response<PatronCreateResponse>

    /**
     * POST api/patrones/vista-previa
     * Preview a classification pattern
     * Authenticated, read-only endpoint (CLA-15): for a candidate CONTAINS text, a target category and a financial month, lists the movements the pattern would move — the engine (longest wins, then oldest; accent-insensitive) would pick it — and the pattern that already holds the text, if any (CLA-17). Incomes, movements changed by hand and movements already in the category are excluded. Nothing is written. Requires x-api-key + a valid session.
     * Responses:
     *  - 200: Preview of the candidate pattern for the resolved periodo.
     *  - 400: Invalid patron (`PATRON_INVALIDO`), invalid periodo (`PERIODO_INVALIDO`) or a malformed body (`BODY_INVALIDO`).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: Or the account is on the free plan: managing categories and patterns is Plus (CLA-09), `code` PLAN_PLUS_REQUERIDO, checked before anything else. The category is a protected system category, which accepts no patterns (CLA-18). `code` CATEGORIA_INTERNA.
     *  - 404: Anti-enumeration: categoriaId does not exist or does not belong to the authenticated user.
     *  - 503: The classification catalog could not be read; retry later. `code` CATALOGO_NO_DISPONIBLE.
     *
     * @param apiPatronesVistaPreviaPostRequest  (optional)
     * @return [PatronVistaPreviaResponse]
     */
    @POST("api/patrones/vista-previa")
    suspend fun apiPatronesVistaPreviaPost(@Body apiPatronesVistaPreviaPostRequest: ApiPatronesVistaPreviaPostRequest? = null): Response<PatronVistaPreviaResponse>

    /**
     * POST api/perfil/google/desvincular
     * Unlink the Google identity from the current account
     * Authenticated endpoint (US-041, VINC041-05) that re-verifies the current password and clears the CALLER&#39;s own googleSub. Idempotent: a second call after success still responds 204. Rejected for a wrong current password (403 PERFIL_RECHAZADO), and when the account has no passwordHash (403 VINCULO_REQUIERE_PASSWORD — CA-03: an account may never be left without an access method). Mounted unconditionally, independent of whether Google login is currently active.
     * Responses:
     *  - 204: The Google identity is no longer linked.
     *  - 400: Malformed body.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: An incorrect current password, or the account has no passwordHash to fall back on.
     *
     * @param apiPerfilGoogleDesvincularPostRequest  (optional)
     * @return [Unit]
     */
    @POST("api/perfil/google/desvincular")
    suspend fun apiPerfilGoogleDesvincularPost(@Body apiPerfilGoogleDesvincularPostRequest: ApiPerfilGoogleDesvincularPostRequest? = null): Response<Unit>

    /**
     * POST api/perfil/google/vincular
     * Start linking a Google identity to the current account
     * Authenticated endpoint (US-041, VINC041-01/02) that re-verifies the current password and starts the OIDC round trip that will bind a Google identity to the CALLER&#39;s own account — no email matching is involved. Responds with the authorization URL and sets the short-lived &#x60;md_oauth&#x60; cookie carrying an HMAC-signed link intent; the client performs a top-level navigation to that URL. Completion happens at GET /api/auth/google/callback, which redirects to &#x60;/configuracion?google&#x3D;vinculado&#x60; or &#x60;/configuracion?google&#x3D;error&#x60; and issues NO new session. Rejected for a wrong current password (403 PERFIL_RECHAZADO), and when the account already carries a Google identity (409 GOOGLE_YA_VINCULADO — unlink first). 404 when Google login is not active (AUTH-16).
     * Responses:
     *  - 200: The Google OAuth authorization URL to navigate to. Sets Set-Cookie: md_oauth (state, nonce, codeVerifier, signed link).
     *  - 400: Malformed body.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: An incorrect current password.
     *  - 404: Google login is not active — GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET are not both configured (AUTH-16).
     *  - 409: The account already has a linked Google identity.
     *  - 503: Google authorization is temporarily unreachable.
     *
     * @param apiPerfilGoogleDesvincularPostRequest  (optional)
     * @return [VincularGoogleResponse]
     */
    @POST("api/perfil/google/vincular")
    suspend fun apiPerfilGoogleVincularPost(@Body apiPerfilGoogleDesvincularPostRequest: ApiPerfilGoogleDesvincularPostRequest? = null): Response<VincularGoogleResponse>

    /**
     * PATCH api/perfil/password
     * Change the current user&#39;s password
     * Authenticated endpoint that changes the caller&#39;s own password (US-040, PERF040-03/05/06). &#x60;passwordActual&#x60; is REQUIRED. On success, EVERY OTHER active session belonging to the caller&#39;s user is revoked — the session that made this request stays valid. A wrong &#x60;passwordActual&#x60; returns the SAME generic 403 PERFIL_RECHAZADO used by &#x60;PATCH /api/perfil&#x60; (anti-enumeration) — 403, never 401: 401 is reserved for an invalid session. &#x60;passwordNueva&#x60; must satisfy the domain password rules (8-128 characters) — an invalid one is rejected with 400 PASSWORD_INVALIDA before any write. Requires x-api-key + a valid session.
     * Responses:
     *  - 204: Password changed. No response body — every other session was revoked.
     *  - 400: Malformed body, or an invalid passwordNueva.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: An incorrect current password.
     *
     * @param apiPerfilPasswordPatchRequest  (optional)
     * @return [Unit]
     */
    @PATCH("api/perfil/password")
    suspend fun apiPerfilPasswordPatch(@Body apiPerfilPasswordPatchRequest: ApiPerfilPasswordPatchRequest? = null): Response<Unit>

    /**
     * PATCH api/perfil
     * Update the current user profile (nombre and/or email)
     * Authenticated endpoint that updates the caller&#39;s own nombre and/or email (US-040, PERF040-01/02/03/04/07). &#x60;passwordActual&#x60; is REQUIRED whenever &#x60;email&#x60; is present. On an email change the ciphertext and blind index are rewritten together in one atomic update, so login keeps working with the NEW address and stops working with the old one. A wrong &#x60;passwordActual&#x60; and an email already claimed by another account return the SAME generic 403 PERFIL_RECHAZADO (anti-enumeration) — 403, never 401: 401 is reserved for an invalid session. Requires x-api-key + a valid session.
     * Responses:
     *  - 200: Profile updated; the full updated identity is returned.
     *  - 400: Malformed body, or an invalid nombre/email.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: Wrong current password, or the email is already in use.
     *
     * @param apiPerfilPatchRequest  (optional)
     * @return [AuthMeResponse]
     */
    @PATCH("api/perfil")
    suspend fun apiPerfilPatch(@Body apiPerfilPatchRequest: ApiPerfilPatchRequest? = null): Response<AuthMeResponse>

    /**
     * GET api/perfil/presupuesto
     * Get the current user&#39;s budget profile
     * Authenticated endpoint that returns the caller&#39;s budget profile (issue #110, PER-03..PER-06): its id and three targets in basis points that sum 10000. A user who never chose a profile gets 50_30_20. Requires x-api-key + a valid session.
     * Responses:
     *  - 200: The caller's budget profile.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *
     * @return [PerfilPresupuestoResponse]
     */
    @GET("api/perfil/presupuesto")
    suspend fun apiPerfilPresupuestoGet(): Response<PerfilPresupuestoResponse>

    /**
     * PUT api/perfil/presupuesto
     * Replace the current user&#39;s budget profile
     * Authenticated endpoint that replaces the caller&#39;s budget profile (issue #110, PER-03..PER-06). Send a predefined id (50_30_20, 65_20_15, 80_10_10, shown as «Salir de deudas», or 90_5_5), or &#x60;personalizado&#x60; with three non-negative targets in basis points. Custom targets that do not sum 10000 return 400 PERFIL_NO_SUMA_100 and a negative target returns 400 META_INVALIDA; in both cases the stored profile does not change. &#x60;GET /api/resumen&#x60;, &#x60;GET /api/resumen/anual&#x60;, &#x60;GET /api/resumen/semaforo&#x60; and &#x60;GET /api/buckets/{bucket}/detalle&#x60; measure every month against the current profile. Requires x-api-key + a valid session.
     * Responses:
     *  - 200: Profile saved; the stored profile is returned.
     *  - 400: Malformed body (BODY_INVALIDO), custom targets that do not sum 10000 (PERFIL_NO_SUMA_100), or a negative target (META_INVALIDA).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and this function is Plus (PLA-01). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written.
     *
     * @param perfilPresupuestoUpdateRequest  (optional)
     * @return [PerfilPresupuestoResponse]
     */
    @PUT("api/perfil/presupuesto")
    suspend fun apiPerfilPresupuestoPut(@Body perfilPresupuestoUpdateRequest: PerfilPresupuestoUpdateRequest? = null): Response<PerfilPresupuestoResponse>

    /**
     * GET api/periodos
     * Months that have movements for the session user
     * Feeds the month selector of Resumen, Detalle de bucket and Ingresos del mes. Lists every month (YYYY-MM, UTC) in which the session user has at least one movement: any transaction counts, expense or income-only, whatever its category (internal categories included) — the same rule as the default period of GET /api/resumen, with the same UTC month derivation, so a listed month always has data there. Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation). Ordering: &#x60;periodos&#x60; most recent first, no duplicates; empty list when the user has no movements.
     * Responses:
     *  - 200: Months with data, most recent first.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *
     * @return [PeriodosResponse]
     */
    @GET("api/periodos")
    suspend fun apiPeriodosGet(): Response<PeriodosResponse>

    /**
     * GET api/plan
     * Plan of the session user (free or Plus)
     * The API decides whether the account has Plus (ADR-006): it does when it has a store subscription in force or a grant in force (the 30-day trial, the lifetime grant of a tester or the Fundador purchase). The apps show this answer and never authorise from what the store SDK reports. A subscription or grant that ends leaves the account on the free plan with all its data (PLA-07). Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).
     * Responses:
     *  - 200: The caller's plan.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *
     * @return [PlanResponse]
     */
    @GET("api/plan")
    suspend fun apiPlanGet(): Response<PlanResponse>

    /**
     * GET api/resumen/anual
     * Annual 50/30/20 breakdown
     * Authenticated endpoint returning the 50/30/20 budget breakdown for all 12 months of a year (US-030). Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation). Ordering: &#x60;meses&#x60; always holds exactly 12 entries, January to December (ascending &#x60;periodo&#x60;).
     * Responses:
     *  - 200: Annual resumen for the resolved year.
     *  - 400: Invalid anio — either a transport-shape mismatch or a malformed/out-of-range value (domain-level).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and the month asked for is before the months it sees (the latest month with movements and the ones before it, up to `planGratis.mesesVisibles` of `GET /api/config`). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written; the data stays stored and Plus sees it.
     *
     * @param anio Year, e.g. 2026. Absent defaults to the current year. Range/format is validated by the domain, not this schema. (optional)
     * @return [ResumenAnualResponse]
     */
    @GET("api/resumen/anual")
    suspend fun apiResumenAnualGet(@Query("anio") anio: kotlin.String? = null): Response<ResumenAnualResponse>

    /**
     * GET api/resumen
     * Monthly 50/30/20 breakdown
     * Authenticated endpoint returning the 50/30/20 budget breakdown for a month (US-015/016). Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).
     * Responses:
     *  - 200: Monthly resumen for the resolved period.
     *  - 400: Invalid periodo — either a transport-shape mismatch or a malformed YYYY-MM value (domain-level, PeriodoMes VO).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and the month asked for is before the months it sees (the latest month with movements and the ones before it, up to `planGratis.mesesVisibles` of `GET /api/config`). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written; the data stays stored and Plus sees it.
     *
     * @param periodo Month period, format YYYY-MM (e.g. 2026-07). Absent defaults to the latest month with at least one transaction for this user, falling back to the current month when the user has none (issue #747). Format is validated by the domain, not this schema. (optional)
     * @return [ResumenMesResponse]
     */
    @GET("api/resumen")
    suspend fun apiResumenGet(@Query("periodo") periodo: kotlin.String? = null): Response<ResumenMesResponse>

    /**
     * GET api/resumen/lectura
     * Month reading for the home screen
     * Authenticated endpoint with what the home screen says about a month beyond its 50/30/20 figures (issue #326): the date of the last movement (VIS-04), what is left unspent, how many movements sit in \&quot;Desconocido\&quot; (MOV-05) and the phrase of the month, worded by the API in money (VIS-03, VIS-17). It resolves &#x60;periodo&#x60; exactly as &#x60;GET /api/resumen&#x60;, so both describe the same month for the same request. Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).
     * Responses:
     *  - 200: Month reading for the resolved period.
     *  - 400: Invalid periodo — either a transport-shape mismatch or a malformed YYYY-MM value (domain-level, PeriodoMes VO).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and the month asked for is before the months it sees (the latest month with movements and the ones before it, up to `planGratis.mesesVisibles` of `GET /api/config`). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written; the data stays stored and Plus sees it.
     *
     * @param periodo Month period, format YYYY-MM (e.g. 2026-07). Absent defaults to the latest month with at least one transaction for this user, falling back to the current month when the user has none (issue #747). Format is validated by the domain, not this schema. (optional)
     * @return [LecturaMesResponse]
     */
    @GET("api/resumen/lectura")
    suspend fun apiResumenLecturaGet(@Query("periodo") periodo: kotlin.String? = null): Response<LecturaMesResponse>

    /**
     * GET api/resumen/semaforo
     * Semáforo detail: zone-band edges, diagnosis, and CLP-to-Verde advice
     * Authenticated sibling detail endpoint to GET /api/resumen (US-049): exposes the semáforo classification&#39;s WHY and WHAT-TO-DO — per-bucket zone-band edges, a backend-generated Spanish diagnosis naming the driving bucket(s), and a CLP amount+direction that would return each Amarillo/Rojo bucket to Verde. Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation, ISO-01/ISO-02).
     * Responses:
     *  - 200: Semáforo detail for the resolved period.
     *  - 400: Invalid periodo — either a transport-shape mismatch or a malformed YYYY-MM value (domain-level, PeriodoMes VO).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and the month asked for is before the months it sees (the latest month with movements and the ones before it, up to `planGratis.mesesVisibles` of `GET /api/config`). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written; the data stays stored and Plus sees it.
     *
     * @param periodo Month period, format YYYY-MM (e.g. 2026-07). Absent defaults to the latest month with at least one transaction for this user, falling back to the current month when the user has none (issue #747). Format is validated by the domain, not this schema. (optional)
     * @return [SemaforoDetalleResponse]
     */
    @GET("api/resumen/semaforo")
    suspend fun apiResumenSemaforoGet(@Query("periodo") periodo: kotlin.String? = null): Response<SemaforoDetalleResponse>

    /**
     * DELETE api/sesiones
     * Sign out on every device
     * Authenticated endpoint that revokes every session of the CALLER&#39;s account, the calling one included: every device, this one too, has to sign in again. No request body. The session cookie is cleared on success; a repeated call with the now-revoked session answers 401. An anonymous account (no Apple, Google or password, ADR-013) is refused with 409 CUENTA_ANONIMA and nothing is revoked: it could not sign in again and would lose its data.
     * Responses:
     *  - 204: Every session revoked. No response body.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 409: Anonymous account (code CUENTA_ANONIMA). Nothing was revoked; link the account first.
     *
     * @return [Unit]
     */
    @DELETE("api/sesiones")
    suspend fun apiSesionesDelete(): Response<Unit>

    /**
     * PATCH api/transacciones/{id}/categoria
     * Reclassify a transaction
     * Authenticated endpoint that manually reassigns a transaction to a category (and its derived bucket) (US-013 S4). With &#x60;aplicarAParecidos&#x60; (CLA-03), the same transaction also creates the suggested pattern in that category (or moves the existing one there, CLA-17) and moves the similar movements of &#x60;periodo&#x60;; &#x60;movidos&#x60; counts them (0 without the option). Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).
     * Responses:
     *  - 200: Transaction reclassified.
     *  - 400: Invalid categoriaId — the given id does not resolve against the caller's own catalog, or belongs to another user (scrubbed, CategoriaDesconocidaError; ADR-037 — the closed enum gate is retired; ADR-042 — the contract identifies the categoria by id, not name). With aplicarAParecidos also: a malformed aplicarAParecidos (`BODY_INVALIDO`), no suggested text for the glosa (`PATRON_INVALIDO`) or an invalid periodo (`PERIODO_INVALIDO`).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: With aplicarAParecidos: the category is a protected system category, which accepts no patterns (CLA-18), `code` CATEGORIA_INTERNA; or the account is on the free plan and the periodo is before the months it sees (S14), `code` PLAN_PLUS_REQUERIDO.
     *  - 404: Anti-enumeration: the transaction does not exist or does not belong to the authenticated user.
     *  - 503: With aplicarAParecidos: the classification catalog could not be read; nothing was saved. `code` CATALOGO_NO_DISPONIBLE.
     *
     * @param id Transaction id (raw path param). Existence/ownership is checked by the use case, not this schema.
     * @param apiTransaccionesIdCategoriaPatchRequest  (optional)
     * @return [TransaccionesCategoriaResponse]
     */
    @PATCH("api/transacciones/{id}/categoria")
    suspend fun apiTransaccionesIdCategoriaPatch(@Path("id") id: kotlin.String, @Body apiTransaccionesIdCategoriaPatchRequest: ApiTransaccionesIdCategoriaPatchRequest? = null): Response<TransaccionesCategoriaResponse>

    /**
     * PATCH api/transacciones/{id}/ignorado
     * Mark or unmark a movement as ignored
     * Authenticated endpoint (MOV-04). An ignored movement stays in the movement lists with &#x60;ignorado: true&#x60; but counts in no total or percentage: the monthly summary and semáforo, the annual summary, the bucket detail and the income total. An ignored income no longer adds to the detected income base; a declared income is unaffected. Any movement can be marked, imported or manual. Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).
     * Responses:
     *  - 200: Flag saved.
     *  - 400: `ignorado` is missing or not a boolean; nothing was saved. `code` BODY_INVALIDO.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 404: Anti-enumeration: the transaction does not exist or does not belong to the authenticated user.
     *
     * @param id Transaction id (raw path param). Existence/ownership is checked by the use case, not this schema.
     * @param transaccionesIgnoradoRequest  (optional)
     * @return [TransaccionesIgnoradoResponse]
     */
    @PATCH("api/transacciones/{id}/ignorado")
    suspend fun apiTransaccionesIdIgnoradoPatch(@Path("id") id: kotlin.String, @Body transaccionesIgnoradoRequest: TransaccionesIgnoradoRequest? = null): Response<TransaccionesIgnoradoResponse>

    /**
     * GET api/transacciones/{id}/parecidos
     * Suggest a pattern from a transaction
     * Authenticated, read-only endpoint (CLA-03): the CONTAINS text suggested from the glosa of the transaction, how many OTHER movements of the periodo would move to &#x60;categoriaId&#x60; with it (incomes, movements changed by hand and movements already there excluded), and the pattern that already holds the text, if any (CLA-17). &#x60;patron&#x60; is null when there is nothing to offer. Requires x-api-key + a valid session.
     * Responses:
     *  - 200: Suggestion for the resolved periodo.
     *  - 400: Missing categoriaId (`PARAMETROS_INVALIDOS`) or an invalid periodo (`PERIODO_INVALIDO`).
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and the month asked for is before the months it sees (the latest month with movements and the ones before it, up to `planGratis.mesesVisibles` of `GET /api/config`). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written; the data stays stored and Plus sees it.
     *  - 404: Anti-enumeration: the transaction (`TRANSACCION_NO_ENCONTRADA`) or the category (`CATEGORIA_NO_ENCONTRADA`) does not exist or does not belong to the authenticated user.
     *  - 503: The classification catalog could not be read; retry later. `code` CATALOGO_NO_DISPONIBLE.
     *
     * @param id Transaction id (raw path param). Existence/ownership is checked by the use case, not this schema.
     * @param categoriaId Target category the person is choosing.
     * @param periodo Financial month YYYY-MM. Absent ⇒ the last month with data. (optional)
     * @return [TransaccionesParecidosResponse]
     */
    @GET("api/transacciones/{id}/parecidos")
    suspend fun apiTransaccionesIdParecidosGet(@Path("id") id: kotlin.String, @Query("categoriaId") categoriaId: kotlin.String, @Query("periodo") periodo: kotlin.String? = null): Response<TransaccionesParecidosResponse>

    /**
     * POST api/transacciones/reevaluar
     * Re-run the caller&#39;s classification patterns over all transactions
     * Authenticated endpoint that re-runs CategorizarTransaccionUseCase with the caller&#39;s CURRENT pattern catalog against ALL of their persisted transactions — categorized or not, no period filter. A determined classification (a matched pattern, or the Ingreso rule) overwrites the existing categoria/bucket. A row where no pattern matched is left exactly as it is — never cleared. Rows whose determined classification already matches their current value are not re-written (transaccionesActualizadas counts real changes only). Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).
     * Responses:
     *  - 200: Reevaluation completed.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 500: Infrastructure fault — the caller's pattern catalog could not be loaded, or the batched write of reassignments failed (CategorizacionFallidaError). Retryable.
     *
     * @return [ReevaluarCategoriasResponse]
     */
    @POST("api/transacciones/reevaluar")
    suspend fun apiTransaccionesReevaluarPost(): Response<ReevaluarCategoriasResponse>

    /**
     * POST api/traspasos/descartados
     * Discard a suggested transfer
     * Authenticated endpoint (rule 4). Remembers a rejected pair (charge + credit): it is never suggested again, while each movement can still appear in a different pair. Idempotent. Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).
     * Responses:
     *  - 204: Pair discarded (also when it already was).
     *  - 400: Malformed body. `code` BODY_INVALIDO.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 404: Anti-enumeration: a movement does not exist or does not belong to the authenticated user.
     *
     * @param traspasoParRequest  (optional)
     * @return [Unit]
     */
    @POST("api/traspasos/descartados")
    suspend fun apiTraspasosDescartadosPost(@Body traspasoParRequest: TraspasoParRequest? = null): Response<Unit>

    /**
     * DELETE api/traspasos/{id}
     * Undo a transfer between own accounts
     * Authenticated endpoint (rule 4). Undoes a confirmed transfer: both movements count again. Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).
     * Responses:
     *  - 204: Transfer undone.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 404: Anti-enumeration: the transfer does not exist or does not belong to the authenticated user.
     *
     * @param id Transfer id (raw path param).
     * @return [Unit]
     */
    @DELETE("api/traspasos/{id}")
    suspend fun apiTraspasosIdDelete(@Path("id") id: kotlin.String): Response<Unit>

    /**
     * POST api/traspasos
     * Confirm a transfer between own accounts
     * Authenticated endpoint (rule 4). Confirms that a charge and a credit are one transfer between the user&#39;s own accounts: from then on neither movement counts as income or expense in any total (summaries, semáforo, bucket details, income), and both are listed with &#x60;traspaso: true&#x60;. Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).
     * Responses:
     *  - 201: Transfer confirmed.
     *  - 400: `code` BODY_INVALIDO (malformed body) or TRASPASO_INVALIDO (the pair does not meet the criteria: a charge and a credit of the same amount, in different accounts, at most 3 days apart, neither ignored nor an overdraft credit). Nothing was saved.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 404: Anti-enumeration: a movement does not exist or does not belong to the authenticated user.
     *  - 409: `code` TRASPASO_YA_CONFIRMADO: a movement already belongs to a confirmed transfer.
     *
     * @param traspasoParRequest  (optional)
     * @return [TraspasoCreadoResponse]
     */
    @POST("api/traspasos")
    suspend fun apiTraspasosPost(@Body traspasoParRequest: TraspasoParRequest? = null): Response<TraspasoCreadoResponse>

    /**
     * GET api/traspasos/sugeridos
     * Suggested transfers between own accounts
     * Authenticated endpoint (rule 4). Suggests pairs of movements that look like a transfer between the same user&#39;s accounts: a charge in one account and a credit of the same amount in ANOTHER account, at most 3 calendar days apart, neither ignored nor an overdraft credit nor already in a confirmed transfer. At least one of the two falls in the period. A movement appears in at most one suggestion (smallest date gap first) and a discarded pair is never suggested again. The user confirms with &#x60;POST /api/traspasos&#x60;. Without the second account imported, nothing is suggested. Requires x-api-key + a valid session (RNF-SEC-006, per-user isolation).
     * Responses:
     *  - 200: Suggested pairs for the resolved period (possibly none).
     *  - 400: Invalid periodo (malformed YYYY-MM, domain-level). `code` PERIODO_INVALIDO.
     *  - 401: No valid API key (`code` API_KEY_INVALIDA) or no valid session — missing, unknown or expired token (`code` SESION_INVALIDA).
     *  - 403: The account is on the free plan and the month asked for is before the months it sees (the latest month with movements and the ones before it, up to `planGratis.mesesVisibles` of `GET /api/config`). `code` PLAN_PLUS_REQUERIDO. Nothing was read or written; the data stays stored and Plus sees it.
     *
     * @param periodo Month period, format YYYY-MM (e.g. 2026-07), resolved with the cut-off day of the user like the other month endpoints. Absent defaults to the latest month with at least one transaction for this user. Format is validated by the domain, not this schema. (optional)
     * @return [TraspasosSugeridosResponse]
     */
    @GET("api/traspasos/sugeridos")
    suspend fun apiTraspasosSugeridosGet(@Query("periodo") periodo: kotlin.String? = null): Response<TraspasosSugeridosResponse>

    /**
     * GET version
     * Deployed build info
     * Public, unauthenticated endpoint exposing the currently deployed build (ADR-030).
     * Responses:
     *  - 200: Build info for the currently deployed API instance.
     *
     * @return [VersionResponse]
     */
    @GET("version")
    suspend fun versionGet(): Response<VersionResponse>

}
