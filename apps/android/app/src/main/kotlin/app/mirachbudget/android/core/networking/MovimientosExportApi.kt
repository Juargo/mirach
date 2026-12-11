package app.mirachbudget.android.core.networking

import okhttp3.ResponseBody
import retrofit2.Response
import retrofit2.http.GET

/**
 * `GET /api/movimientos/exportar`, declared by hand. The generated call returns `Response<String>`,
 * which the scalars converter builds with `ResponseBody.string()`: that decodes the body and drops
 * the UTF-8 BOM. The export must reach the person's file byte for byte (S3, S6), so the raw body is read.
 */
interface MovimientosExportApi {
    @GET("api/movimientos/exportar")
    suspend fun apiMovimientosExportarGet(): Response<ResponseBody>
}
