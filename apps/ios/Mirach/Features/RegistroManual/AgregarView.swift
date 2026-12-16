import SwiftUI

/// Where the «Agregar» tab can go from its root.
enum AgregarRoute: Hashable {
    case subirCartola
    case registrarAMano
    /// Pushed from the upload flow. The stack's path is typed, so every screen it can push is a route here.
    case cartolasSubidas
    case guiaBanco
    /// Screen 25 from the result of an import: the suggested transfers of the latest month.
    case traspasos
}

/// Screen 06, «Agregar transacción»: the root of the «Agregar» tab. Two ways to add movements: a
/// statement from the bank (the upload flow, unchanged) or one typed by hand (MOV-02).
struct AgregarView: View {
    @Binding var path: [AgregarRoute]
    let subir: SubirCartolaViewModel
    let api: any MirachAPI
    /// An import was deleted from «Cartolas subidas»: the Resumen must reload.
    var onCartolaDeleted: @MainActor () -> Void = {}
    /// «Ver resumen del mes» after an import: the shell switches to the Resumen tab.
    let onShowSummary: () -> Void
    /// The server saved a movement typed by hand; the argument is what VoiceOver announces.
    let onManualSaved: @MainActor (String) -> Void
    /// UI tests only: see `SubirCartolaView.testFixtureURL`.
    var testFixtureURL: URL?

    var body: some View {
        NavigationStack(path: $path) {
            ScrollView {
                VStack(alignment: .leading, spacing: MirachSpacing.m) {
                    Text("¿Cómo quieres agregar movimientos?")
                        .mirachText(.cuerpo)
                        .foregroundStyle(Color.Mirach.Base.mutedForeground)
                        .accessibilityIdentifier("agregar.intro")
                    choice(
                        .subirCartola, title: "Subir cartola", icon: "square.and.arrow.up",
                        detail: "Importa los movimientos de un archivo de tu banco.", id: "agregar.subir"
                    )
                    choice(
                        .registrarAMano, title: "Registrar a mano", icon: "square.and.pencil",
                        detail: "Agrega un gasto o un ingreso que no viene en una cartola, por ejemplo un pago en efectivo.",
                        id: "agregar.manual"
                    )
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, MirachSpacing.l)
                .padding(.vertical, MirachSpacing.m)
            }
            .background(Color.Mirach.Base.background.ignoresSafeArea(.all))
            .navigationTitle("Agregar")
            .navigationBarTitleDisplayMode(.inline)
            .navigationDestination(for: AgregarRoute.self) { route in
                switch route {
                case .subirCartola:
                    SubirCartolaView(
                        viewModel: subir, api: api, onCartolaDeleted: onCartolaDeleted,
                        onShowSummary: onShowSummary, testFixtureURL: testFixtureURL
                    )
                case .registrarAMano:
                    RegistroManualView(api: api, onSaved: onManualSaved)
                case .cartolasSubidas:
                    CartolasSubidasView(api: api, onChange: onCartolaDeleted)
                case .guiaBanco:
                    GuiaBancoListView(api: api, origen: .subirCartola)
                case .traspasos:
                    // A confirmed or undone transfer changes the Resumen; the result's count is read again.
                    TraspasosView(api: api, periodo: nil) {
                        onCartolaDeleted()
                        Task { await subir.refreshTraspasos() }
                    }
                }
            }
        }
    }

    private func choice(_ route: AgregarRoute, title: String, icon: String, detail: String, id: String) -> some View {
        NavigationLink(value: route) {
            HStack(alignment: .top, spacing: MirachSpacing.m) {
                Image(systemName: icon)
                    .mirachText(.cuerpoDestacado)
                    .foregroundStyle(Color.Mirach.Base.foreground)
                    .frame(width: 28)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: MirachSpacing.xs) {
                    Text(title).mirachText(.cuerpoDestacado).foregroundStyle(Color.Mirach.Base.foreground)
                    Text(detail)
                        .mirachText(.etiqueta)
                        .foregroundStyle(Color.Mirach.Base.mutedForeground)
                        .multilineTextAlignment(.leading)
                }
                Spacer(minLength: 0)
                Image(systemName: "chevron.right")
                    .mirachText(.etiqueta)
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
                    .accessibilityHidden(true)
            }
            .padding(MirachSpacing.m)
            .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            .background(Color.Mirach.Base.card, in: RoundedRectangle(cornerRadius: MirachRadius.base))
            .overlay(RoundedRectangle(cornerRadius: MirachRadius.base).strokeBorder(Color.Mirach.Base.border, lineWidth: 1))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(title). \(detail)")
        .accessibilityAddTraits(.isButton)
        .accessibilityIdentifier(id)
    }
}
