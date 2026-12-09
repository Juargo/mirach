package app.mirachbudget.android.features.subircartola

/**
 * One bank's download guide (S4, screen 17): the short steps to get the statement file. The copy is
 * mirrored with iOS and shipped as written; it is only help, it never takes part in bank detection.
 */
internal data class GuiaBanco(val name: String, val steps: List<String>) {
    companion object {
        val all: List<GuiaBanco> = listOf(
            GuiaBanco(
                "Banco de Chile",
                listOf(
                    "Entra a Banco en Línea con tu RUT y clave.",
                    "Ve a «Productos» › «Cuentas» › «Consultar» › «Saldos y Movimientos».",
                    "Toca el ícono de descarga, arriba a la derecha de la tabla.",
                    "Elige «Excel».",
                ),
            ),
            GuiaBanco(
                "BancoEstado",
                listOf(
                    "Entra a Banca en Línea con tu RUT y clave.",
                    "Ve a «Cuentas» › «Cartola Histórica».",
                    "Elige el período y descarga el archivo; si solo aparece PDF, descarga el PDF.",
                ),
            ),
            GuiaBanco(
                "BCI",
                listOf(
                    "Entra a la App Bci con tu clave de internet.",
                    "Toca los tres puntos junto a tu cuenta.",
                    "Elige «Buscar mi cartola histórica».",
                    "Elige el año y el mes, y descárgala.",
                ),
            ),
            GuiaBanco(
                "Santander",
                listOf(
                    "Entra al sitio privado o a la app con tu RUT y clave.",
                    "Busca «Cartola de Cuenta Corriente».",
                    "Elige el período y descarga el archivo; si solo aparece PDF, descarga el PDF.",
                ),
            ),
            GuiaBanco(
                "Itaú",
                listOf(
                    "Entra a Banco en Línea de itau.cl con tu RUT y clave.",
                    "Busca «Cartola histórica».",
                    "Elige «Cuenta corriente» y el período.",
                    "Descarga el PDF.",
                ),
            ),
        )
    }
}
