package app.mirachbudget.android.core.networking

import app.mirachbudget.android.core.api.generated.models.ApiMovimientosPostRequestAnyOf
import app.mirachbudget.android.core.api.generated.models.ApiMovimientosPostRequestAnyOf1
import app.mirachbudget.android.core.api.generated.models.RegistrarMovimientoManualResponse
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.POST

/**
 * `POST /api/movimientos`, declared by hand. The generated call takes `ApiMovimientosPostRequest`, which
 * has the Gasto's fields only, so an Ingreso cannot be sent with it. These two overloads send the
 * generated variants of the `anyOf` (income / expense), which serialize to exactly the fields the API
 * accepts: the Ingreso carries neither `bucket` nor `categoriaId`, not even as null.
 */
interface MovimientosManualApi {
    @POST("api/movimientos")
    suspend fun registrarIngreso(@Body request: ApiMovimientosPostRequestAnyOf): Response<RegistrarMovimientoManualResponse>

    @POST("api/movimientos")
    suspend fun registrarGasto(@Body request: ApiMovimientosPostRequestAnyOf1): Response<RegistrarMovimientoManualResponse>
}
