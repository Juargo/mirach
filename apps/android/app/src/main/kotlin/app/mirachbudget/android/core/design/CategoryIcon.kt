package app.mirachbudget.android.core.design

import androidx.annotation.DrawableRes
import app.mirachbudget.android.R

/**
 * The category icons of the API's allowed list (`icono-categoria.ts`) as Lucide vector drawables
 * (`res/drawable/ic_categoria_*.xml`). A value the app does not know, or `null`, gets the generic
 * tag: never an error. [options] is in the catalog's order (CLA-11), for the picker. Mirrors iOS
 * `CategoryIcon`, including the spoken names.
 */
object CategoryIcon {
    data class Option(val value: String, @DrawableRes val drawable: Int, val label: String)

    @DrawableRes
    val generic: Int = R.drawable.ic_categoria_tag

    val options: List<Option> = listOf(
        Option("shopping-cart", R.drawable.ic_categoria_shopping_cart, "Carrito de compras"),
        Option("car", R.drawable.ic_categoria_car, "Auto"),
        Option("bus", R.drawable.ic_categoria_bus, "Bus"),
        Option("pill", R.drawable.ic_categoria_pill, "Medicamentos"),
        Option("heart-pulse", R.drawable.ic_categoria_heart_pulse, "Salud"),
        Option("house", R.drawable.ic_categoria_house, "Casa"),
        Option("zap", R.drawable.ic_categoria_zap, "Electricidad"),
        Option("credit-card", R.drawable.ic_categoria_credit_card, "Tarjeta"),
        Option("shopping-bag", R.drawable.ic_categoria_shopping_bag, "Compras"),
        Option("package", R.drawable.ic_categoria_package, "Paquete"),
        Option("tv", R.drawable.ic_categoria_tv, "Televisión"),
        Option("coffee", R.drawable.ic_categoria_coffee, "Café"),
        Option("utensils", R.drawable.ic_categoria_utensils, "Comida"),
        Option("piggy-bank", R.drawable.ic_categoria_piggy_bank, "Ahorro"),
        Option("trending-up", R.drawable.ic_categoria_trending_up, "Inversión"),
        Option("paw-print", R.drawable.ic_categoria_paw_print, "Mascotas"),
        Option("book", R.drawable.ic_categoria_book, "Libros"),
        Option("shirt", R.drawable.ic_categoria_shirt, "Ropa"),
        Option("plane", R.drawable.ic_categoria_plane, "Viajes"),
        Option("gift", R.drawable.ic_categoria_gift, "Regalos"),
        Option("smartphone", R.drawable.ic_categoria_smartphone, "Celular"),
        Option("dumbbell", R.drawable.ic_categoria_dumbbell, "Ejercicio"),
        Option("arrow-left-right", R.drawable.ic_categoria_arrow_left_right, "Transferencias"),
        Option("circle-help", R.drawable.ic_categoria_circle_help, "Otro"),
    )

    /**
     * Values CLA-11 dropped from the allowed list (issue #159). Rows saved before keep them, so they
     * are still drawn and spoken, but the picker no longer offers them.
     */
    private val retired: List<Option> = listOf(
        Option("fuel", R.drawable.ic_categoria_fuel, "Combustible"),
        Option("wifi", R.drawable.ic_categoria_wifi, "Internet"),
        Option("graduation-cap", R.drawable.ic_categoria_graduation_cap, "Educación"),
        Option("shield", R.drawable.ic_categoria_shield, "Seguro"),
        Option("bike", R.drawable.ic_categoria_bike, "Bicicleta"),
        Option("gamepad-2", R.drawable.ic_categoria_gamepad_2, "Juegos"),
    )

    val allowedValues: List<String> get() = options.map { it.value }

    @DrawableRes
    fun drawable(icono: String?): Int = option(icono)?.drawable ?: generic

    /** The spoken name of the icon; `null` for no icon or one the app does not know. */
    fun label(icono: String?): String? = option(icono)?.label

    private fun option(icono: String?): Option? = icono?.let { value -> (options + retired).firstOrNull { it.value == value } }
}
