package app.mirachbudget.android.features.ingresos

import app.mirachbudget.android.core.networking.Ingreso
import app.mirachbudget.android.core.networking.IngresosMes
import app.mirachbudget.android.core.networking.Periodo
import java.time.Instant

object IngresosSamples {
    val septiembre = Periodo(2026, 9)
    val agosto = Periodo(2026, 8)

    val sueldo = Ingreso("i1", Instant.parse("2026-09-03T12:00:00Z"), "SUELDO EMPRESA", "Banco de Chile", 1_650_000)
    val honorarios = Ingreso("i2", Instant.parse("2026-09-10T12:00:00Z"), "HONORARIOS", "Manual", 70_000)
    val sobregiro = Ingreso("i3", Instant.parse("2026-09-12T12:00:00Z"), "ABONO SOBREGIRO", "BCI", 100_000, sobregiro = true)

    fun mes(periodo: Periodo = septiembre, transacciones: List<Ingreso> = listOf(sueldo, honorarios)) = IngresosMes(
        periodo = periodo,
        total = transacciones.filterNot { it.outsideTotals }.sumOf { it.monto },
        conteo = transacciones.size,
        transacciones = transacciones,
    )
}
