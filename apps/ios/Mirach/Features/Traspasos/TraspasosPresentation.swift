import Foundation

/// The words of screen 25, «Confirmar traspaso propio», and of the entry that opens it. Amounts
/// go through `Format`, so the figures never depend on the device's locale.
enum TraspasosPresentation {
    static let title = "Confirmar traspaso propio"
    static let intro = "Estos movimientos parecen un traspaso entre tus cuentas. "
        + "Si lo confirmas, no cuentan como ingreso ni gasto."
    static let loading = "Cargando traspasos…"
    static let empty = "No hay traspasos por confirmar este mes."
    static let confirm = "Confirmar"
    static let discard = "No es traspaso"
    static let undo = "Deshacer"
    static let retry = "Reintentar"

    static let confirmedNotice = "Traspaso confirmado"
    /// The API has no way to bring a discarded pair back, so this notice has no «Deshacer».
    static let discardedNotice = "No volveremos a sugerir este par."

    // MARK: entry points (Movimientos, Subir cartola)

    /// «Revisar 1 traspaso posible», «Revisar 3 traspasos posibles».
    static func entryTitle(_ count: Int) -> String {
        count == 1 ? "Revisar 1 traspaso posible" : "Revisar \(count) traspasos posibles"
    }

    // MARK: cards

    /// The amount of the transfer. The sign belongs to the side of the account, not to the transfer.
    static func amount(_ pair: TraspasoSugerido) -> String {
        "$" + Format.grouped(pair.cargo.monto.magnitude)
    }

    /// «Sale de Banco de Chile».
    static func outgoing(_ pair: TraspasoSugerido) -> String { "Sale de \(pair.cargo.origen)" }

    /// «Llega a BancoEstado».
    static func incoming(_ pair: TraspasoSugerido) -> String { "Llega a \(pair.abono.origen)" }

    /// «TRANSF A CTA PROPIA · 3 oct».
    static func detail(_ side: LadoTraspaso) -> String {
        "\(side.descripcion) · \(Format.shortDate(side.fecha))"
    }

    /// A card as VoiceOver reads it, one sentence per fact.
    static func cardLabel(_ pair: TraspasoSugerido) -> String {
        "\(amount(pair)). \(outgoing(pair)): \(detail(pair.cargo)). \(incoming(pair)): \(detail(pair.abono))"
    }

    static func confirmHint(_ pair: TraspasoSugerido) -> String {
        "Confirma el traspaso de \(amount(pair)) entre tus cuentas"
    }

    static func discardHint(_ pair: TraspasoSugerido) -> String {
        "No volveremos a sugerir este par"
    }

    // MARK: errors on confirm, discard and undo

    static let alreadyInTransfer = "Uno de estos movimientos ya está en otro traspaso."
    static let movementGone = "Ese movimiento ya no existe."
    static let criteriaNotMet = "Estos movimientos ya no forman un traspaso."

    static func saveFailed(connection: Bool) -> String {
        connection
            ? "No pudimos guardar el cambio. Revisa tu conexión e inténtalo de nuevo."
            : "No pudimos guardar el cambio. Inténtalo de nuevo."
    }

    /// What a failed write says. The three answers the API names (400, 404, 409) are about the
    /// pair itself, so the screen reads the list again after showing them.
    static func message(for error: TraspasoError) -> String {
        switch error {
        case .alreadyInTransfer: alreadyInTransfer
        case .movementNotFound: movementGone
        case .criteriaNotMet: criteriaNotMet
        }
    }
}
