import SwiftUI

/// Screen 46, «Detalle de la cartola»: what one import brought in, before deleting it.
struct CartolaDetalleView: View {
    @State private var viewModel: CartolaDetalleViewModel
    @Environment(\.dismiss) private var dismiss
    @Environment(\.dynamicTypeSize) private var typeSize
    @AccessibilityFocusState private var noticeFocused: Bool

    init(
        cartola: CartolaSubida, api: any MirachAPI,
        delete: @escaping @MainActor (CartolaSubida) async -> CartolasSubidasViewModel.Message?,
        refreshList: @escaping @MainActor () async -> Void
    ) {
        _viewModel = State(initialValue: CartolaDetalleViewModel(cartola: cartola, api: api, delete: delete, refreshList: refreshList))
    }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 0) {
                header
                content
            }
            .padding(.horizontal, MirachSpacing.l)
            .padding(.vertical, MirachSpacing.m)
        }
        .background(Color.Mirach.Base.background.ignoresSafeArea(.all))
        .navigationTitle(CartolasPresentation.titulo)
        .navigationBarTitleDisplayMode(.inline)
        .task { await viewModel.loadIfNeeded() }
        .alert(
            "¿Eliminar esta cartola?",
            isPresented: Binding(get: { viewModel.isConfirming }, set: { if !$0 { viewModel.cancelDeletion() } })
        ) {
            Button("Eliminar", role: .destructive) { Task { await viewModel.confirmDeletion() } }
            Button("Cancelar", role: .cancel) {}
        } message: {
            Text(CartolasPresentation.confirmation(viewModel.cartola))
        }
        .onChange(of: viewModel.notice) {
            guard let notice = viewModel.notice else { return }
            noticeFocused = true
            AccessibilityNotification.Announcement(notice).post()
        }
        .onChange(of: viewModel.isClosed) { if viewModel.isClosed { dismiss() } }
    }

    // MARK: header

    private var header: some View {
        let cartola = viewModel.cartola
        let ok = cartola.estado == .procesada
        return VStack(alignment: .leading, spacing: MirachSpacing.xs) {
            Text(CartolasPresentation.banco(cartola))
                .mirachText(.cuerpoDestacado)
                .foregroundStyle(Color.Mirach.Base.foreground)
            Text(cartola.nombreArchivo)
                .mirachText(.etiqueta)
                .lineLimit(1)
                .truncationMode(.middle)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
            Text(Format.shortDate(cartola.fecha))
                .mirachText(.etiqueta)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
            Label(CartolasPresentation.estado(cartola), systemImage: ok ? "checkmark.circle" : "exclamationmark.triangle")
                .mirachText(.etiqueta)
                .foregroundStyle(ok ? Color.Mirach.Feedback.successText : Color.Mirach.Feedback.errorText)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.bottom, MirachSpacing.m)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(CartolasPresentation.rowLabel(cartola))
        .accessibilityIdentifier("cartola.detalle.header")
    }

    // MARK: states

    @ViewBuilder
    private var content: some View {
        notice
        switch viewModel.state {
        case .loading:
            VStack(spacing: MirachSpacing.s) {
                ProgressView()
                Text("Cargando cartola…").mirachText(.cuerpo).foregroundStyle(Color.Mirach.Base.mutedForeground)
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 32)
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("cartola.detalle.loading")
        case .failed(let failure):
            VStack(spacing: MirachSpacing.s) {
                Text(CartolasPresentation.failure(failure, loading: "la cartola"))
                    .mirachText(.cuerpo)
                    .multilineTextAlignment(.center)
                    .foregroundStyle(Color.Mirach.Feedback.errorText)
                Button("Reintentar") { Task { await viewModel.retry() } }
                    .prominentButton()
                    .accessibilityIdentifier("cartola.detalle.retry")
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 32)
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("cartola.detalle.error")
            deleteButton
        case .loaded(let detalle):
            if detalle.cartola.estado == .procesada {
                summary(detalle)
                movements(detalle)
            } else {
                failedImport(detalle.cartola)
            }
            deleteButton
        }
    }

    @ViewBuilder
    private var notice: some View {
        if let text = viewModel.notice {
            Label(text, systemImage: "exclamationmark.triangle")
                .mirachText(.etiqueta)
                .foregroundStyle(Color.Mirach.Feedback.errorText)
                .padding(.bottom, MirachSpacing.s)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(text)
                .accessibilityFocused($noticeFocused)
                .accessibilityIdentifier("cartola.detalle.notice")
        }
    }

    /// A failed import has no movements: its state and reason, no summary and no empty list.
    private func failedImport(_ cartola: CartolaSubida) -> some View {
        VStack(alignment: .leading, spacing: MirachSpacing.xs) {
            Text(CartolasPresentation.notProcessed)
                .mirachText(.cuerpo)
                .foregroundStyle(Color.Mirach.Base.foreground)
            if let reason = CartolasPresentation.motivo(cartola) {
                Text(reason)
                    .mirachText(.etiqueta)
                    .dynamicTypeSize(...DynamicTypeSize.accessibility2)
                    .fixedSize(horizontal: false, vertical: true)
                    .foregroundStyle(Color.Mirach.Base.foreground)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("cartola.detalle.fallida")
    }

    // MARK: summary

    private func summary(_ detalle: CartolaDetalle) -> some View {
        let resumen = detalle.resumen
        let rows: [(String, String)] = [
            ("Período", CartolasPresentation.periodo(resumen)),
            ("Movimientos", CartolasPresentation.movimientos(detalle.cartola)),
            ("Cargos", CartolasPresentation.cargos(resumen)),
            ("Abonos", CartolasPresentation.abonos(resumen)),
        ].compactMap { label, value in value.map { (label, $0) } }
        return VStack(alignment: .leading, spacing: MirachSpacing.xs) {
            ForEach(rows, id: \.0) { label, value in
                Group {
                    if typeSize.isAccessibilitySize {
                        VStack(alignment: .leading, spacing: 2) { Text(label); Text(value).mirachFigures() }
                    } else {
                        HStack { Text(label); Spacer(minLength: MirachSpacing.s); Text(value).mirachFigures() }
                    }
                }
                .mirachText(.cuerpo)
                .foregroundStyle(Color.Mirach.Base.foreground)
                .accessibilityElement(children: .combine)
                .accessibilityIdentifier("cartola.detalle.resumen.\(label)")
            }
        }
        .padding(.bottom, MirachSpacing.m)
    }

    // MARK: movements

    private func movements(_ detalle: CartolaDetalle) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Movimientos")
                .mirachText(.cuerpoDestacado)
                .foregroundStyle(Color.Mirach.Base.foreground)
                .padding(.bottom, MirachSpacing.xs)
                .accessibilityAddTraits(.isHeader)
            ForEach(detalle.movimientos) { CartolaMovimientoRow(movement: $0) }
        }
        .padding(.bottom, MirachSpacing.m)
    }

    private var deleteButton: some View {
        Group {
            if viewModel.isDeleting {
                HStack(spacing: 8) {
                    ProgressView()
                    Text("Eliminando…").mirachText(.etiqueta).foregroundStyle(Color.Mirach.Base.mutedForeground)
                }
                .accessibilityElement(children: .combine)
                .accessibilityIdentifier("cartola.detalle.deleting")
            } else {
                Button(role: .destructive) { viewModel.requestDeletion() } label: {
                    Label("Eliminar cartola", systemImage: "trash").mirachText(.boton)
                }
                .buttonStyle(.borderless)
                .foregroundStyle(Color.Mirach.Feedback.errorText)
                .frame(minHeight: 44, alignment: .leading)
                .accessibilityIdentifier("cartola.detalle.delete")
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.top, MirachSpacing.s)
    }
}

/// A movement of the import: date, description, amount and category, with the marks of the
/// Movimientos screen. It only shows: no «Mover».
private struct CartolaMovimientoRow: View {
    let movement: MovimientoCartola
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(spacing: 0) {
            Group {
                if typeSize.isAccessibilitySize {
                    VStack(alignment: .leading, spacing: MirachSpacing.xs) { text; amount }
                } else {
                    HStack(alignment: .top, spacing: MirachSpacing.s) { text; amount }
                }
            }
            .padding(.vertical, MirachSpacing.s)
            Divider().overlay(Color.Mirach.Base.border)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(CartolasPresentation.movementLabel(movement))
        .accessibilityIdentifier("cartola.detalle.row.\(movement.id)")
    }

    private var text: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(movement.descripcion)
                .mirachText(.cuerpo)
                .foregroundStyle(Color.Mirach.Base.foreground)
            HStack(spacing: MirachSpacing.s) {
                Text("\(Format.shortDate(movement.fecha)) · \(CartolasPresentation.categoria(movement))")
                    .fixedSize(horizontal: false, vertical: true)
                if movement.ignorado { Text(DetalleBucketPresentation.ignoredMark).fixedSize() }
                if movement.sobregiro { Text(IngresosPresentation.overdraftMark).fixedSize() }
                if movement.traspaso { Text(DetalleBucketPresentation.traspasoMark).fixedSize() }
            }
            .mirachText(.etiqueta)
            .foregroundStyle(Color.Mirach.Base.mutedForeground)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var amount: some View {
        Text(CartolasPresentation.amount(movement))
            .mirachText(.cuerpoDestacado)
            .mirachFigures()
            .lineLimit(1)
            .minimumScaleFactor(0.6)
            .foregroundStyle(
                movement.outsideTotals ? Color.Mirach.Base.mutedForeground
                    : movement.esIngreso ? Color.Mirach.Ingreso.text : Color.Mirach.Base.foreground
            )
    }
}
