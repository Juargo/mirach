import SwiftUI

/// Pushed from Perfil.
struct AyudaRoute: Hashable {}

/// "Ayuda y soporte": the FAQ, a way to write to support, and the app version.
struct AyudaView: View {
    let api: any MirachAPI
    @Environment(\.openURL) private var openURL
    @State private var noMailApp = false
    private let appVersion = AyudaContenido.appVersion()

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MirachSpacing.l) {
                faqSection
                contactSection
                Text(AyudaContenido.versionLabel(version: appVersion.version, build: appVersion.build))
                    .mirachText(.etiqueta)
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
                    .accessibilityIdentifier("ayuda.version")
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(MirachSpacing.l)
        }
        .background(Color.Mirach.Base.background.ignoresSafeArea(.all))
        .navigationTitle(AyudaContenido.titulo)
        .navigationBarTitleDisplayMode(.inline)
        .navigationDestination(for: GuiaRoute.self) { _ in GuiaBancoListView(api: api, origen: .ayuda) }
    }

    private var faqSection: some View {
        VStack(alignment: .leading, spacing: MirachSpacing.m) {
            SectionLabel(AyudaContenido.preguntasTitulo)
            ForEach(AyudaContenido.preguntas) { item in
                switch item.respuesta {
                case .abreGuia:
                    NavigationLink(value: GuiaRoute()) {
                        HStack(spacing: MirachSpacing.s) {
                            Text(item.pregunta)
                                .mirachText(.cuerpo)
                                .foregroundStyle(Color.Mirach.Base.foreground)
                            Spacer(minLength: MirachSpacing.s)
                            Image(systemName: "chevron.right")
                                .foregroundStyle(Color.Mirach.Base.mutedForeground)
                                .accessibilityHidden(true)
                        }
                        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("ayuda.guia")
                case .texto(let texto):
                    respuesta(item.pregunta, Text(texto))
                case .conPoliticaDePrivacidad(let texto):
                    respuesta(item.pregunta, Text(conEnlace(texto)))
                }
            }
        }
    }

    private func respuesta(_ pregunta: String, _ texto: Text) -> some View {
        VStack(alignment: .leading, spacing: MirachSpacing.xs) {
            Text(pregunta)
                .mirachText(.cuerpo)
                .fontWeight(.semibold)
                .foregroundStyle(Color.Mirach.Base.foreground)
            texto
                .mirachText(.cuerpo)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .combine)
    }

    /// Makes "Política de privacidad" inside the answer open the privacy page.
    private func conEnlace(_ texto: String) -> AttributedString {
        var atribuido = AttributedString(texto)
        if let rango = atribuido.range(of: AyudaContenido.politicaDePrivacidad) {
            atribuido[rango].link = AyudaContenido.privacidadURL
        }
        return atribuido
    }

    private var contactSection: some View {
        VStack(alignment: .leading, spacing: MirachSpacing.s) {
            SectionLabel(AyudaContenido.contactoTitulo)
            Text(AyudaContenido.contactoTexto)
                .mirachText(.cuerpo)
                .foregroundStyle(Color.Mirach.Base.foreground)
                .fixedSize(horizontal: false, vertical: true)
            Button(AyudaContenido.escribirBoton, action: escribir)
                .prominentButton()
                .accessibilityIdentifier("ayuda.escribir")
            Text(AyudaContenido.soporteEmail)
                .mirachText(.etiqueta)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
                .textSelection(.enabled)
                .accessibilityIdentifier("ayuda.email")
            if noMailApp {
                Label(AyudaContenido.sinCorreoMensaje, systemImage: "exclamationmark.circle")
                    .mirachText(.etiqueta)
                    .foregroundStyle(Color.Mirach.Feedback.errorText)
                    .accessibilityIdentifier("ayuda.sinCorreo")
            }
        }
    }

    private func escribir() {
        noMailApp = false
        openURL(AyudaContenido.mailtoURL(version: appVersion.version, build: appVersion.build)) { aceptado in
            noMailApp = !aceptado
        }
    }
}

/// Pushes the per-bank guide the upload screen also offers.
private struct GuiaRoute: Hashable {}
