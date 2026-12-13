import Foundation

/// The words of "Detalle de bucket": counts and what VoiceOver reads, with the same sign logic
/// as the figures on screen (see `Format`).
enum DetalleBucketPresentation {
    /// What the list says when it could not load; shared with the «Movimientos» tab.
    static func failureMessage(_ failure: DetalleBucketViewModel.Failure) -> String {
        switch failure {
        case .connection: "Problema de conexión. Revisa tu conexión e inténtalo de nuevo."
        case .server: "No pudimos cargar los movimientos. Inténtalo de nuevo en unos segundos."
        case .plusRequired: PlusRequired.message
        }
    }

    static func movements(_ count: Int) -> String {
        count == 1 ? "1 movimiento" : "\(count) movimientos"
    }

    static func categories(_ count: Int) -> String {
        count == 1 ? "1 categoría" : "\(count) categorías"
    }

    static func headerLabel(_ detalle: BucketDetalle) -> String {
        let share = detalle.porcentajeBp.map { "\(Format.percent(bp: $0)) del ingreso" } ?? "sin porcentaje del ingreso"
        var parts = [
            detalle.bucket.label, Format.spokenExpense(detalle.total), share,
        ]
        if let meta = detalle.metaBp { parts.append("Meta \(Format.percent(bp: meta))") }
        parts.append(movements(detalle.totalTransacciones))
        parts.append(categories(detalle.totalCategorias))
        return parts.joined(separator: ". ")
    }

    static func groupLabel(_ group: GrupoCategoria) -> String {
        "\(group.nombre). \(movements(group.conteo)). \(Format.spokenExpense(group.subtotal))"
    }

    static func rowLabel(_ movement: MovimientoBucket) -> String {
        var label = "\(movement.descripcion). \(Format.spokenExpense(movement.monto)). "
            + "\(Format.shortDate(movement.fecha)). \(movement.origen)"
        if movement.ignorado { label += ". \(ignoredSpoken)" }
        if movement.traspaso { label += ". \(traspasoSpoken)" }
        return label
    }

    // MARK: own-account transfers (rule 4)

    /// The visible mark on a confirmed transfer row (color never goes alone).
    static let traspasoMark = "Traspaso"
    /// What VoiceOver adds to a transfer row.
    static let traspasoSpoken = "traspaso entre tus cuentas, no cuenta en los totales"

    // MARK: ignored movements (MOV-04)

    /// The visible mark on an ignored row (color never goes alone).
    static let ignoredMark = "Ignorado"
    /// What VoiceOver adds to an ignored row.
    static let ignoredSpoken = "ignorado, no cuenta en los totales"
    /// The sheet's action when the movement counts.
    static let ignoreAction = "Ignorar movimiento"
    /// The sheet's action when the movement is ignored.
    static let countAgainAction = "Volver a contarlo"

    static func ignoreActionTitle(ignored: Bool) -> String {
        ignored ? countAgainAction : ignoreAction
    }

    /// The notice and the announcement after the toggle; `ignorado` is the new state.
    static func ignoredNotice(ignorado: Bool) -> String {
        ignorado ? "Movimiento ignorado" : "Movimiento contado de nuevo"
    }

    static func ignoreFailed(connection: Bool) -> String {
        connection
            ? "No pudimos actualizar el movimiento. Revisa tu conexión e inténtalo de nuevo."
            : "No pudimos actualizar el movimiento. Inténtalo de nuevo."
    }

    /// «Este movimiento pasará de Deseos a Necesidades y cambiará el cálculo del mes».
    static func bucketChangeMessage(from: Bucket, to: Bucket) -> String {
        "Este movimiento pasará de \(from.label) a \(to.label) y cambiará el cálculo del mes."
    }

    /// What «Guardar» does, or why it cannot yet.
    static func saveHint(_ selection: CategoriaCatalogo?) -> String {
        selection.map { "Mueve el movimiento a \($0.nombre)" } ?? "Elige una categoría primero"
    }

    // MARK: apply to similar movements (CLA-03, Figma 09)

    /// «Aplicar a “netflix”».
    static func applyTitle(_ patron: String) -> String {
        "Aplicar a “\(patron)”"
    }

    /// How many OTHER movements of the month follow, and the next statements always do.
    static func applySubtitle(_ total: Int) -> String {
        switch total {
        case 0: "Los próximos que lleguen"
        case 1: "1 movimiento más y los próximos que lleguen"
        default: "\(total) movimientos más y los próximos que lleguen"
        }
    }

    /// The text already lives in another category: saving moves it here (CLA-17).
    static func applyElsewhere(_ existente: PatronExistente?, categoriaId: String) -> String? {
        guard let existente, existente.categoriaId != categoriaId else { return nil }
        return "Ya está en \(existente.categoria): se moverá aquí."
    }

    /// The checkbox as VoiceOver reads it: title, subtitle and the move, as one sentence.
    static func applyLabel(_ parecidos: Parecidos, categoriaId: String) -> String {
        var parts = [applyTitle(parecidos.patron ?? ""), applySubtitle(parecidos.total)]
        if let elsewhere = applyElsewhere(parecidos.existente, categoriaId: categoriaId) {
            parts.append(String(elsewhere.dropLast()))
        }
        return parts.joined(separator: ". ") + "."
    }

    /// «Movida a Gustos · Ropa», plus « · 3 movidos» when similar movements moved too.
    static func movedAnnouncement(_ result: Reclasificacion) -> String {
        let base = "Movida a \(result.bucket.label) · \(result.categoriaNombre)"
        return result.movidos > 0 ? "\(base) · \(result.movidos) movidos" : base
    }
}
