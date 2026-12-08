package app.mirachbudget.android.features.resumen

import app.mirachbudget.android.core.networking.Bucket
import app.mirachbudget.android.core.networking.BucketResumen
import app.mirachbudget.android.core.networking.FuenteIngreso
import app.mirachbudget.android.core.networking.LecturaMes
import app.mirachbudget.android.core.networking.Periodo
import app.mirachbudget.android.core.networking.ResumenMes
import java.time.LocalDate

object ResumenSamples {
    fun lectura(
        periodo: String = "2026-09",
        datosHasta: LocalDate? = LocalDate.of(2026, 10, 18),
        frase: String? = "Vas dentro de lo que te propusiste en todo.",
        sinGastar: Long? = 120_000,
    ) = LecturaMes(periodo = periodo(periodo), datosHasta = datosHasta, frase = frase, sinGastar = sinGastar)

    fun periodo(text: String): Periodo = checkNotNull(Periodo.parse(text))

    fun mes(
        periodo: String = "2026-09",
        ingreso: Long = 1_000_000,
        sinIngreso: Boolean = false,
        totals: List<Long> = listOf(450_000, 305_000, 0),
    ): ResumenMes {
        val bps = listOf(5_000, 3_000, 2_000)
        return ResumenMes(
            periodo = periodo(periodo),
            sinIngreso = sinIngreso,
            totalIngreso = ingreso,
            estadoGlobal = null,
            estadoMes = null,
            fuenteIngreso = FuenteIngreso.Declarado,
            buckets = Bucket.entries.mapIndexed { i, bucket ->
                BucketResumen(
                    bucket = bucket,
                    total = totals[i],
                    porcentajeBp = if (sinIngreso) null else (totals[i] * 10_000 / ingreso).toInt(),
                    metaBp = bps[i],
                    estado = null,
                )
            },
        )
    }
}
