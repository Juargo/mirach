import Foundation

/// The words of "Cartolas subidas": what a row says, the confirmation before deleting and what
/// VoiceOver reads. The status is always a word, never only a colour.
enum CartolasPresentation {
    static func banco(_ cartola: CartolaSubida) -> String {
        cartola.banco ?? "Banco no identificado"
    }

    static func estado(_ cartola: CartolaSubida) -> String {
        cartola.estado == .procesada ? "Procesada" : "Fallida"
    }

    /// A failed import has no movements: nothing to count.
    static func movimientos(_ cartola: CartolaSubida) -> String? {
        guard cartola.estado == .procesada else { return nil }
        return IngresosPresentation.count(cartola.totalTransacciones)
    }

    /// The server's reason, when it sent one worth showing.
    static func motivo(_ cartola: CartolaSubida) -> String? {
        guard cartola.estado == .fallida, let reason = cartola.motivoFallo, !reason.isEmpty else { return nil }
        return reason
    }

    /// The consequence, named before the person confirms (catalog: "Confirmación obligatoria").
    static func confirmation(_ cartola: CartolaSubida) -> String {
        let origin = "\(banco(cartola)) (\(Format.shortDate(cartola.fecha)))"
        guard cartola.estado == .procesada else { return "Se eliminará esta cartola fallida de \(origin)." }
        let count = cartola.totalTransacciones
        let verb = count == 1 ? "eliminará" : "eliminarán"
        return "Se \(verb) \(IngresosPresentation.count(count)) de \(origin). Esta acción no se puede deshacer."
    }

    static func rowLabel(_ cartola: CartolaSubida) -> String {
        var parts = [banco(cartola), cartola.nombreArchivo, Format.shortDate(cartola.fecha), estado(cartola)]
        if let count = movimientos(cartola) { parts.append(count) }
        var label = parts.joined(separator: ". ")
        if let reason = motivo(cartola) { label += ". Motivo: \(reason)" }
        return label
    }

    // MARK: detail (screen 46)

    static let titulo = "Detalle de la cartola"
    static let notProcessed = "Esta cartola no se pudo procesar."
    static let gone = "Esta cartola ya no existe."
    static let sinCategoria = "Sin categoría"

    /// `3 oct`, or `2 sep – 3 oct`; `nil` when the import brought no movements.
    static func periodo(_ resumen: ResumenCartola) -> String? {
        switch (resumen.desde, resumen.hasta) {
        case (let desde?, let hasta?):
            let from = Format.shortDate(desde), to = Format.shortDate(hasta)
            return from == to ? from : "\(from) \u{2013} \(to)"
        case (let one?, nil), (nil, let one?): return Format.shortDate(one)
        case (nil, nil): return nil
        }
    }

    static func cargos(_ resumen: ResumenCartola) -> String { Format.money(resumen.totalCargos) }

    static func abonos(_ resumen: ResumenCartola) -> String { Format.income(resumen.totalAbonos) }

    static func categoria(_ movement: MovimientoCartola) -> String { movement.categoria ?? sinCategoria }

    /// A cargo as an expense, an abono as an income, as the Movimientos and Ingresos screens show them.
    static func amount(_ movement: MovimientoCartola) -> String {
        movement.esIngreso ? Format.income(movement.monto) : Format.money(movement.monto)
    }

    static func movementLabel(_ movement: MovimientoCartola) -> String {
        let spoken = movement.esIngreso ? Format.spokenIncome(movement.monto) : Format.spokenExpense(movement.monto)
        var label = "\(movement.descripcion). \(Format.shortDate(movement.fecha)). \(spoken). \(categoria(movement))"
        if movement.ignorado { label += ". \(DetalleBucketPresentation.ignoredSpoken)" }
        if movement.sobregiro { label += ". \(IngresosPresentation.overdraftSpoken)" }
        if movement.traspaso { label += ". \(DetalleBucketPresentation.traspasoSpoken)" }
        return label
    }

    /// The same words as the failure of the list, for a screen that loads one thing.
    static func failure(_ failure: CartolasSubidasViewModel.Failure, loading what: String) -> String {
        failure == .connection
            ? "Problema de conexión. Revisa tu conexión e inténtalo de nuevo."
            : "No pudimos cargar \(what). Inténtalo de nuevo en unos segundos."
    }
}
