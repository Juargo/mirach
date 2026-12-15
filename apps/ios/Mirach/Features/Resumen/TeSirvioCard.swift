import SwiftUI

/// SOP-03: the inline question under the summary of the month, once per confirmed import.
struct TeSirvioCard: View {
    let onAnswer: (RespuestaTeSirvio) -> Void
    let onDismiss: () -> Void

    var body: some View {
        Nota {
            HStack(alignment: .top, spacing: MirachSpacing.s) {
                Text("¿Te sirvió este resumen?")
                    .mirachText(.cuerpoDestacado)
                    .foregroundStyle(Color.Mirach.Base.foreground)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .accessibilityAddTraits(.isHeader)
                Button(action: onDismiss) {
                    Image(systemName: "xmark")
                        .foregroundStyle(Color.Mirach.Base.mutedForeground)
                        .frame(minWidth: 44, minHeight: 44)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Descartar")
                .accessibilityIdentifier("resumen.teSirvio.descartar")
            }
            HStack(spacing: MirachSpacing.s) {
                Button("Sí") { onAnswer(.si) }
                    .secondaryButton()
                    .accessibilityIdentifier("resumen.teSirvio.si")
                Button("No") { onAnswer(.no) }
                    .secondaryButton()
                    .accessibilityIdentifier("resumen.teSirvio.no")
            }
        }
        .accessibilityIdentifier("resumen.teSirvio")
    }
}
