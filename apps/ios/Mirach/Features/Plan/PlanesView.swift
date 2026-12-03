import SwiftUI

/// Pushes the plans screen from the screens that link to it (Perfil, the PLA-09 notice).
struct PlanesRoute: Hashable {}

/// What a screen needs to open the plans. Screens receive `nil` when this build cannot sell,
/// and then show no link.
struct PlanesAccess {
    let api: any MirachAPI
    let purchases: any PlusPurchases
    let userId: String
    /// The account got Plus: the shell makes every screen read again, since the limits are gone.
    let onPlanChanged: @MainActor () -> Void

    static let linkTitle = "Ver planes"
}

/// "Planes": the plan of the account, what it can buy and "Restaurar compras" (PLA-03, PLA-05,
/// PLA-10). Pushed inside the caller's navigation stack.
struct PlanesView: View {
    @State private var viewModel: PlanesViewModel

    init(
        api: any MirachAPI, purchases: any PlusPurchases, userId: String,
        onPlanChanged: @escaping @MainActor () -> Void = {}
    ) {
        _viewModel = State(initialValue: PlanesViewModel(
            api: api, purchases: purchases, userId: userId, onPlanChanged: onPlanChanged
        ))
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MirachSpacing.l) {
                content
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(MirachSpacing.l)
        }
        .background(Color.Mirach.Base.background.ignoresSafeArea(.all))
        .navigationTitle(PlanesContenido.title)
        .navigationBarTitleDisplayMode(.inline)
        .task { await viewModel.load() }
        .onChange(of: viewModel.aviso) {
            if let aviso = viewModel.aviso {
                AccessibilityNotification.Announcement(aviso.texto).post()
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        switch viewModel.state {
        case .loading:
            VStack(spacing: 12) {
                ProgressView()
                Text("Cargando los planes…")
                    .mirachText(.cuerpo)
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 48)
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("planes.loading")
        case .failed:
            VStack(spacing: 12) {
                Text(PlanesContenido.cargaFallida)
                    .mirachText(.cuerpo)
                    .multilineTextAlignment(.center)
                    .foregroundStyle(Color.Mirach.Feedback.errorText)
                Button("Reintentar") { Task { await viewModel.load() } }
                    .prominentButton()
                    .accessibilityIdentifier("planes.retry")
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 48)
            .accessibilityIdentifier("planes.error")
        case .loaded(let contenido):
            estado(contenido.estado)
            beneficios
            if let nota = contenido.nota {
                Nota {
                    Text(nota)
                        .mirachText(.etiqueta)
                        .foregroundStyle(Color.Mirach.Base.foreground)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .accessibilityIdentifier("planes.nota")
            }
            ForEach(contenido.ofertas) { oferta in
                self.oferta(oferta)
            }
            if let aviso = viewModel.aviso {
                Text(aviso.texto)
                    .mirachText(.etiqueta)
                    .foregroundStyle(aviso.esError ? Color.Mirach.Feedback.errorText : Color.Mirach.Feedback.successText)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("planes.aviso")
            }
            footer(showsRenewal: contenido.ofertas.contains { $0.producto != .fundador })
        }
    }

    private func estado(_ estado: PlanEstado) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            SectionLabel("Tu plan")
            Text(estado.titulo)
                .mirachText(.cuerpo)
                .foregroundStyle(Color.Mirach.Base.foreground)
            if let detalle = estado.detalle {
                Text(detalle)
                    .mirachText(.etiqueta)
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("planes.estado")
    }

    private var beneficios: some View {
        VStack(alignment: .leading, spacing: MirachSpacing.s) {
            SectionLabel(PlanesContenido.beneficiosTitle)
            ForEach(PlanesContenido.beneficios, id: \.self) { beneficio in
                Label(beneficio, systemImage: "checkmark")
                    .mirachText(.cuerpo)
                    .foregroundStyle(Color.Mirach.Base.foreground)
            }
        }
        .accessibilityIdentifier("planes.beneficios")
    }

    private func oferta(_ oferta: PlanesContenido.Oferta) -> some View {
        VStack(alignment: .leading, spacing: MirachSpacing.s) {
            VStack(alignment: .leading, spacing: 4) {
                Text(oferta.titulo)
                    .mirachText(.cuerpo)
                    .foregroundStyle(Color.Mirach.Base.foreground)
                Text(oferta.detalle)
                    .mirachText(.etiqueta)
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .accessibilityElement(children: .combine)
            Button {
                Task { await viewModel.comprar(oferta.producto) }
            } label: {
                if viewModel.comprando == oferta.producto {
                    ProgressView()
                } else {
                    Text(oferta.accion)
                }
            }
            .prominentButton()
            .disabled(viewModel.ocupado)
            .accessibilityIdentifier("planes.comprar.\(oferta.producto.rawValue)")
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(MirachSpacing.m)
        .background(Color.Mirach.Base.card, in: RoundedRectangle(cornerRadius: MirachRadius.base))
    }

    private func footer(showsRenewal: Bool) -> some View {
        VStack(alignment: .leading, spacing: MirachSpacing.s) {
            Button {
                Task { await viewModel.restaurar() }
            } label: {
                if viewModel.restaurando {
                    ProgressView()
                } else {
                    Text(PlanesContenido.restaurar)
                }
            }
            .secondaryButton()
            .disabled(viewModel.ocupado)
            .accessibilityIdentifier("planes.restaurar")
            if showsRenewal {
                Text(PlanesContenido.renovacion)
                    .mirachText(.etiqueta)
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
                    .fixedSize(horizontal: false, vertical: true)
            }
            HStack(spacing: MirachSpacing.m) {
                Link(PlanesContenido.terminosTitle, destination: PlanesContenido.terminosURL)
                Link(PlanesContenido.privacidadTitle, destination: PlanesContenido.privacidadURL)
            }
            .mirachText(.etiqueta)
        }
    }
}
