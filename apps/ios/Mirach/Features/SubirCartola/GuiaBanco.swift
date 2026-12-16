import Foundation

/// Screen 17 (IMP-08): how to download a statement from each bank. Copy mirrored by Android
/// `GuiaBanco`; it never takes part in uploading or in bank detection.
struct GuiaBanco: Hashable, Identifiable, Sendable {
    let bank: String
    let steps: [String]

    var id: String { bank }

    /// The `guia_banco_abierta` event for this guide's steps being opened.
    func openedEvent(from origen: OrigenGuiaBanco) -> EventoProducto {
        .guiaBancoAbierta(banco: bank, origen: origen)
    }

    static let all: [GuiaBanco] = [
        GuiaBanco(bank: "Banco de Chile", steps: [
            "Entra a Banco en Línea con tu RUT y clave.",
            "Ve a «Productos» › «Cuentas» › «Consultar» › «Saldos y Movimientos».",
            "Toca el ícono de descarga, arriba a la derecha de la tabla.",
            "Elige «Excel».",
        ]),
        GuiaBanco(bank: "BancoEstado", steps: [
            "Entra a Banca en Línea con tu RUT y clave.",
            "Ve a «Cuentas» › «Cartola Histórica».",
            "Elige el período y descarga el archivo; si solo aparece PDF, descarga el PDF.",
        ]),
        GuiaBanco(bank: "BCI", steps: [
            "Entra a la App Bci con tu clave de internet.",
            "Toca los tres puntos junto a tu cuenta.",
            "Elige «Buscar mi cartola histórica».",
            "Elige el año y el mes, y descárgala.",
        ]),
        GuiaBanco(bank: "Santander", steps: [
            "Entra al sitio privado o a la app con tu RUT y clave.",
            "Busca «Cartola de Cuenta Corriente».",
            "Elige el período y descarga el archivo; si solo aparece PDF, descarga el PDF.",
        ]),
        GuiaBanco(bank: "Itaú", steps: [
            "Entra a Banco en Línea de itau.cl con tu RUT y clave.",
            "Busca «Cartola histórica».",
            "Elige «Cuenta corriente» y el período.",
            "Descarga el PDF.",
        ]),
    ]
}
