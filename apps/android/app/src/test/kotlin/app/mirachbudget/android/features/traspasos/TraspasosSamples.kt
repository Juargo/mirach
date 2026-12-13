package app.mirachbudget.android.features.traspasos

import app.mirachbudget.android.core.networking.Periodo
import app.mirachbudget.android.core.networking.TraspasoMovimiento
import app.mirachbudget.android.core.networking.TraspasoSugerido
import app.mirachbudget.android.core.networking.TraspasosSugeridos
import java.time.Instant

object TraspasosSamples {
    val septiembre = Periodo(2026, 9)

    fun par(n: Int = 1, monto: Long = 250_000) = TraspasoSugerido(
        cargo = TraspasoMovimiento("c$n", Instant.parse("2026-09-03T00:00:00Z"), "TRASPASO A CUENTA $n", monto, "Banco de Chile"),
        abono = TraspasoMovimiento("a$n", Instant.parse("2026-09-04T00:00:00Z"), "ABONO TRASPASO $n", monto, "BCI"),
    )

    fun sugeridos(vararg pares: TraspasoSugerido) = TraspasosSugeridos(septiembre, pares.toList())
}
