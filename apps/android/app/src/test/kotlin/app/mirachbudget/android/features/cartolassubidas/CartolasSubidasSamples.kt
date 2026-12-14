package app.mirachbudget.android.features.cartolassubidas

import app.mirachbudget.android.core.networking.CartolaDetalle
import app.mirachbudget.android.core.networking.CartolaSubida
import app.mirachbudget.android.core.networking.MovimientoCartola
import java.time.Instant

/** A processed import, a failed one whose bank was never resolved, and an older processed one (as on iOS). */
object CartolasSubidasSamples {
    val procesada = CartolaSubida(
        id = "g-3",
        banco = "Banco de Chile",
        nombreArchivo = "cartola-septiembre.xlsx",
        estado = CartolaSubida.Estado.Procesada,
        motivoFallo = null,
        fecha = Instant.ofEpochSecond(1_790_985_600),
        totalTransacciones = 37,
    )
    val fallida = CartolaSubida(
        id = "g-2",
        banco = null,
        nombreArchivo = "estado-de-cuenta.pdf",
        estado = CartolaSubida.Estado.Fallida,
        motivoFallo = "No se reconoció el formato del archivo",
        fecha = Instant.ofEpochSecond(1_790_899_200),
        totalTransacciones = 0,
    )
    val unMovimiento = CartolaSubida(
        id = "g-1",
        banco = "BancoEstado",
        nombreArchivo = "cuenta-rut.xlsx",
        estado = CartolaSubida.Estado.Procesada,
        motivoFallo = null,
        fecha = Instant.ofEpochSecond(1_788_307_200),
        totalTransacciones = 1,
    )
    val cartolas = listOf(procesada, fallida, unMovimiento)
}

/** The detail of [CartolasSubidasSamples.procesada]: an expense, an income and a transfer without category. */
object CartolaDetalleSamples {
    val gasto = MovimientoCartola(
        id = "t-1",
        fecha = Instant.ofEpochSecond(1_790_985_600),
        descripcion = "Supermercado Lider",
        cargo = 12_500,
        abono = 0,
        categoria = "Supermercado",
        ignorado = false,
        sobregiro = false,
        traspaso = false,
    )
    val ingreso = MovimientoCartola(
        id = "t-2",
        fecha = Instant.ofEpochSecond(1_791_072_000),
        descripcion = "Sueldo",
        cargo = 0,
        abono = 900_000,
        categoria = "Sueldo",
        ignorado = false,
        sobregiro = false,
        traspaso = false,
    )
    val traspaso = MovimientoCartola(
        id = "t-3",
        fecha = Instant.ofEpochSecond(1_791_158_400),
        descripcion = "Traspaso a cuenta propia",
        cargo = 50_000,
        abono = 0,
        categoria = null,
        ignorado = false,
        sobregiro = false,
        traspaso = true,
    )
    val procesada = CartolaDetalle(
        cartola = CartolasSubidasSamples.procesada,
        desde = Instant.ofEpochSecond(1_790_985_600),
        hasta = Instant.ofEpochSecond(1_791_158_400),
        totalCargos = 62_500,
        totalAbonos = 900_000,
        movimientos = listOf(gasto, ingreso, traspaso),
    )
    val fallida = CartolaDetalle(
        cartola = CartolasSubidasSamples.fallida,
        desde = null,
        hasta = null,
        totalCargos = 0,
        totalAbonos = 0,
        movimientos = emptyList(),
    )
}
