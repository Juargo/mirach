import SwiftUI

/// What the app says when the API answers 403 `PLAN_PLUS_REQUERIDO` (S9, S14, S15): the function
/// is part of Plus and the account is on the free plan. Nothing was read or written.
enum PlusRequired {
    /// The words of the API (`PlanPlusRequeridoError`), and the ones every screen shows.
    static let message = "Esta función es parte de Mirach Plus."

    /// The statement upload shows what the server says, since the answer for a bank over the
    /// free plan's limit may explain it (S15); without a text, the generic message. The number of
    /// banks is never written in the app.
    static func uploadMessage(server: String) -> String {
        let trimmed = server.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? message : trimmed
    }
}

extension EnvironmentValues {
    /// How a screen opens the plans from a "Plus required" message. `nil` when this build cannot
    /// sell: the message then shows alone. The signed-in area sets it once for every screen.
    @Entry var planesAccess: PlanesAccess?
}

/// The plans over the current screen, for the places that cannot push them (sheets, forms).
private struct PlanesSheet: View {
    let planes: PlanesAccess
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            PlanesView(
                api: planes.api, purchases: planes.purchases, userId: planes.userId,
                onPlanChanged: planes.onPlanChanged
            )
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cerrar") { dismiss() }
                        .accessibilityIdentifier("plus.cerrarPlanes")
                }
            }
        }
    }
}

/// «Ver planes» under a message the screen already shows. Nothing when this build cannot sell, or
/// when `isShown` is false (the caller checks the text it shows).
struct PlusRequiredAction: View {
    var isShown = true
    @Environment(\.planesAccess) private var planes
    @State private var showingPlanes = false

    /// Shows the action when `text` is the "Plus required" message.
    init(for text: String?) { isShown = text == PlusRequired.message }
    init() {}

    var body: some View {
        if isShown, let planes {
            Button(PlanesAccess.linkTitle) { showingPlanes = true }
                .secondaryButton()
                .accessibilityIdentifier("plus.verPlanes")
                .sheet(isPresented: $showingPlanes) { PlanesSheet(planes: planes) }
        }
    }
}

/// A screen that could not load because its content is Plus: the message, with «Ver planes» when
/// this build can sell (`Aviso`) and the message alone when it cannot (`Nota`). A retry cannot help.
struct PlusRequiredNote: View {
    var text = PlusRequired.message
    var identifier = "plus.required"
    var topPadding = MirachSpacing.xl
    @Environment(\.planesAccess) private var planes
    @State private var showingPlanes = false

    var body: some View {
        Group {
            if let planes {
                Aviso(message: text, action: PlanesAccess.linkTitle) { showingPlanes = true }
                    .sheet(isPresented: $showingPlanes) { PlanesSheet(planes: planes) }
            } else {
                Nota {
                    Text(text)
                        .mirachText(.etiqueta)
                        .foregroundStyle(Color.Mirach.Base.foreground)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
        .padding(.top, topPadding)
        .accessibilityIdentifier(identifier)
    }
}
