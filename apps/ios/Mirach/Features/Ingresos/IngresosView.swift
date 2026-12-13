import SwiftUI

/// Where the Resumen's income card leads: that month's incomes.
struct IngresosRoute: Hashable {
    let periodo: Periodo
}

/// "Ingresos del mes": the month's incomes with their total and origin. A tap on a row offers
/// «Ignorar movimiento» (or «Volver a contarlo»), MOV-04.
struct IngresosView: View {
    @State private var viewModel: IngresosViewModel

    /// `onChanged`: an income was ignored or counted again, so the Resumen's figures changed.
    init(api: any MirachAPI, periodo: Periodo, onChanged: @escaping @MainActor () -> Void = {}) {
        _viewModel = State(initialValue: IngresosViewModel(api: api, periodo: periodo, onChanged: onChanged))
    }

    var body: some View {
        ScrollView {
            // Lazy: the list is never paged, so only the visible rows are built.
            LazyVStack(alignment: .leading, spacing: MirachSpacing.m) {
                content
            }
            .padding(.horizontal, MirachSpacing.l)
            .padding(.vertical, MirachSpacing.m)
        }
        // Pull to refresh repeats the query for the month on screen.
        .refreshable { await viewModel.refresh() }
        .background(Color.Mirach.Base.background.ignoresSafeArea(.all))
        .navigationTitle("Ingresos")
        .navigationBarTitleDisplayMode(.inline)
        // The task restarts whenever the view reappears: that must neither drop the month nor
        // leave a load that was cancelled midway as an endless spinner.
        .task { await viewModel.loadIfNeeded() }
        .safeAreaInset(edge: .bottom) {
            if let notice = viewModel.notice {
                IngresosNoticeStrip(notice: notice, isUpdating: viewModel.isUpdating) {
                    Task { await viewModel.undo() }
                }
            }
        }
        .onChange(of: viewModel.notice) { _, notice in
            if let notice { AccessibilityNotification.Announcement(notice.text).post() }
        }
        .confirmationDialog(
            viewModel.chosen?.descripcion ?? "",
            isPresented: Binding(get: { viewModel.chosen != nil }, set: { if !$0 { viewModel.dismissChoice() } }),
            titleVisibility: .visible,
            presenting: viewModel.chosen
        ) { ingreso in
            Button(DetalleBucketPresentation.ignoreActionTitle(ignored: ingreso.ignorado)) {
                Task { await viewModel.toggleIgnored(ingreso) }
            }
            .accessibilityIdentifier("ingresos.ignore")
            // Only an income typed by hand can be deleted (MOV-09); the confirmation comes next.
            if ingreso.esManual {
                Button(RegistroManualPresentation.deleteAction, role: .destructive) {
                    viewModel.askToDelete(ingreso)
                }
                .accessibilityIdentifier("ingresos.delete")
            }
            Button("Cancelar", role: .cancel) {}
        }
        .alert(
            RegistroManualPresentation.deleteTitle,
            isPresented: Binding(get: { viewModel.pendingDeletion != nil }, set: { _ in }),
            presenting: viewModel.pendingDeletion
        ) { _ in
            Button("Cancelar", role: .cancel) { viewModel.cancelDeletion() }
            Button(RegistroManualPresentation.deleteConfirm, role: .destructive) {
                Task { await viewModel.confirmDeletion() }
            }
        } message: { ingreso in
            Text("\(ingreso.descripcion). \(RegistroManualPresentation.deleteMessage)")
        }
    }

    @ViewBuilder
    private var content: some View {
        switch viewModel.state {
        case .loading:
            VStack(spacing: MirachSpacing.m) {
                ProgressView()
                Text("Cargando ingresos…")
                    .mirachText(.cuerpo)
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 48)
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("ingresos.loading")
        case .failed(.plusRequired):
            PlusRequiredNote()
        case .failed(let failure):
            VStack(spacing: MirachSpacing.m) {
                Text(failure == .connection
                    ? "Problema de conexión. Revisa tu conexión e inténtalo de nuevo."
                    : "No pudimos cargar los ingresos. Inténtalo de nuevo en unos segundos.")
                    .mirachText(.cuerpo)
                    .multilineTextAlignment(.center)
                    .foregroundStyle(Color.Mirach.Feedback.errorText)
                Button("Reintentar") { Task { await viewModel.retry() } }
                    .prominentButton()
                    .accessibilityIdentifier("ingresos.retry")
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 48)
            .accessibilityIdentifier("ingresos.error")
        case .loaded(let ingresos):
            MonthSelector(
                periodo: ingresos.periodo,
                anterior: viewModel.anterior,
                siguiente: viewModel.siguiente,
                select: { periodo in Task { await viewModel.select(periodo) } },
                idPrefix: "ingresos",
                titleFont: .mirach(.cuerpoDestacado)
            )
            if let text = viewModel.refreshNotice {
                Label(text, systemImage: "exclamationmark.triangle")
                    .mirachText(.etiqueta)
                    .foregroundStyle(Color.Mirach.Feedback.errorText)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(text)
                    .accessibilityIdentifier("ingresos.notice")
            }
            if ingresos.transacciones.isEmpty {
                VStack(spacing: MirachSpacing.s) {
                    Text("Sin ingresos en \(Format.month(ingresos.periodo))")
                        .mirachText(.cuerpoDestacado)
                        .foregroundStyle(Color.Mirach.Base.foreground)
                    Text("No hay ingresos registrados para este período.")
                        .mirachText(.cuerpo)
                        .foregroundStyle(Color.Mirach.Base.mutedForeground)
                }
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
                .padding(.top, 32)
                .accessibilityElement(children: .combine)
                .accessibilityIdentifier("ingresos.empty")
            } else {
                IngresosHeader(ingresos: ingresos)
                ForEach(ingresos.transacciones) { ingreso in
                    IngresoRow(ingreso: ingreso) { viewModel.choose(ingreso) }
                }
            }
        }
    }
}

private struct IngresosHeader: View {
    let ingresos: IngresosMes

    var body: some View {
        VStack(alignment: .leading, spacing: MirachSpacing.s) {
            Text(MirachCopy.Bucket.ingreso)
                .mirachText(.etiqueta)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
            Text(Format.income(ingresos.total))
                .mirachText(.numeroGrande)
                .mirachFigures()
                // A figure must not wrap or truncate: it shrinks first.
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .foregroundStyle(Color.Mirach.Ingreso.text)
            Text(IngresosPresentation.count(ingresos.conteo))
                .mirachText(.cuerpo)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(IngresosPresentation.headerLabel(ingresos))
        .accessibilityIdentifier("ingresos.header")
    }
}

/// «Movimiento ignorado» with «Deshacer», or what went wrong. The icon and the words carry the
/// meaning, not the colour; VoiceOver hears it through the announcement the screen posts.
private struct IngresosNoticeStrip: View {
    let notice: IngresosViewModel.Notice
    let isUpdating: Bool
    let undo: () -> Void

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: MirachSpacing.m) {
            Label(notice.text, systemImage: notice.isFailure ? "exclamationmark.triangle" : "checkmark.circle")
                .mirachText(.etiqueta)
                .foregroundStyle(notice.isFailure ? Color.Mirach.Feedback.errorText : Color.Mirach.Feedback.successText)
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(notice.text)
                .accessibilityIdentifier("ingresos.actionNotice")
            if notice.undo != nil {
                Button(MovimientosPresentation.undo, action: undo)
                    .mirachText(.etiqueta)
                    .foregroundStyle(Color.Mirach.Base.foreground)
                    .frame(minWidth: 44, minHeight: 44)
                    .disabled(isUpdating)
                    .accessibilityIdentifier("ingresos.undo")
            }
        }
        .padding(.horizontal, MirachSpacing.m)
        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
        .background(Color.Mirach.Base.card, in: Rectangle())
        .overlay(Rectangle().strokeBorder(Color.Mirach.Base.border, lineWidth: 1))
    }
}

private struct IngresoRow: View {
    let ingreso: Ingreso
    /// A tap on the row: shows its actions.
    let choose: () -> Void
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(spacing: 0) {
            content
                .contentShape(Rectangle())
                .onTapGesture(perform: choose)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(IngresosPresentation.rowLabel(ingreso))
                .accessibilityHint(DetalleBucketPresentation.ignoreActionTitle(ignored: ingreso.ignorado))
                .accessibilityAddTraits(.isButton)
                .accessibilityAction(.default, choose)
                .accessibilityIdentifier("ingresos.row.\(ingreso.id)")
            Divider().overlay(Color.Mirach.Base.border)
        }
    }

    private var content: some View {
        Group {
            if typeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: MirachSpacing.xs) {
                    description
                    amount
                    subtitle
                }
            } else {
                VStack(alignment: .leading, spacing: 2) {
                    HStack(alignment: .firstTextBaseline, spacing: MirachSpacing.m) {
                        description
                        Spacer(minLength: MirachSpacing.s)
                        amount
                    }
                    subtitle
                }
            }
        }
        .padding(.vertical, 10)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var description: some View {
        Text(ingreso.descripcion)
            .mirachText(.cuerpo)
            // The description may take several lines (never cut), capped so a long word wraps
            // by word and not by syllable at the largest sizes.
            .dynamicTypeSize(...DynamicTypeSize.accessibility2)
            .foregroundStyle(Color.Mirach.Base.foreground)
    }

    private var amount: some View {
        Text(Format.income(ingreso.monto))
            .mirachText(.cuerpoDestacado)
            .mirachFigures()
            .lineLimit(1)
            .minimumScaleFactor(0.6)
            // An ignored income, an overdraft credit or a transfer counts in no total: its amount is muted (its mark says why).
            .foregroundStyle(ingreso.outsideTotals ? Color.Mirach.Base.mutedForeground : Color.Mirach.Ingreso.text)
    }

    private var subtitle: some View {
        HStack(spacing: MirachSpacing.s) {
            Text("\(Format.shortDate(ingreso.fecha)) · \(ingreso.origen)")
                // Wrap at word boundaries instead of truncating.
                .fixedSize(horizontal: false, vertical: true)
            if ingreso.ignorado {
                Text(DetalleBucketPresentation.ignoredMark)
                    .fixedSize()
                    .accessibilityIdentifier("ingresos.ignored.\(ingreso.id)")
            }
            if ingreso.sobregiro {
                Text(IngresosPresentation.overdraftMark)
                    .fixedSize()
                    .accessibilityIdentifier("ingresos.overdraft.\(ingreso.id)")
            }
            if ingreso.traspaso {
                Text(DetalleBucketPresentation.traspasoMark)
                    .fixedSize()
                    .accessibilityIdentifier("ingresos.traspaso.\(ingreso.id)")
            }
        }
        .mirachText(.etiqueta)
        .foregroundStyle(Color.Mirach.Base.mutedForeground)
    }
}
