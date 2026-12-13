import SwiftUI

/// Where the entry points lead: the suggested transfers of a month (`nil` is the latest one).
struct TraspasosRoute: Hashable {
    let periodo: Periodo?
}

/// Screen 25, «Confirmar traspaso propio»: each suggested pair as a card with «Confirmar» and
/// «No es traspaso». A confirmation says so with «Deshacer»; a discard is permanent and says that.
struct TraspasosView: View {
    @State private var viewModel: TraspasosViewModel

    /// `onChanged`: a pair was confirmed, discarded or undone, so the screen behind reads again.
    init(api: any MirachAPI, periodo: Periodo?, onChanged: @escaping @MainActor () -> Void = {}) {
        _viewModel = State(initialValue: TraspasosViewModel(api: api, periodo: periodo, onChanged: onChanged))
    }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: MirachSpacing.m) {
                content
            }
            .padding(.horizontal, MirachSpacing.l)
            .padding(.vertical, MirachSpacing.m)
        }
        .refreshable { await viewModel.load() }
        .background(Color.Mirach.Base.background.ignoresSafeArea(.all))
        .navigationTitle(TraspasosPresentation.title)
        .navigationBarTitleDisplayMode(.inline)
        .task { await viewModel.loadIfNeeded() }
        .onDisappear { viewModel.finish() }
        .safeAreaInset(edge: .bottom) {
            if let notice = viewModel.notice {
                NoticeStrip(notice: notice, isUndoing: viewModel.isUndoing) { Task { await viewModel.undo() } }
            }
        }
        .onChange(of: viewModel.notice) { _, notice in
            if let notice { AccessibilityNotification.Announcement(notice.text).post() }
        }
    }

    @ViewBuilder
    private var content: some View {
        switch viewModel.state {
        case .loading:
            VStack(spacing: MirachSpacing.m) {
                ProgressView()
                Text(TraspasosPresentation.loading)
                    .mirachText(.cuerpo)
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 48)
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("traspasos.loading")
        case .failed(.plusRequired):
            PlusRequiredNote()
        case .failed(let failure):
            VStack(spacing: MirachSpacing.m) {
                Text(DetalleBucketPresentation.failureMessage(failure))
                    .mirachText(.cuerpo)
                    .multilineTextAlignment(.center)
                    .foregroundStyle(Color.Mirach.Feedback.errorText)
                Button(TraspasosPresentation.retry) { Task { await viewModel.retry() } }
                    .prominentButton()
                    .accessibilityIdentifier("traspasos.retry")
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 48)
            .accessibilityIdentifier("traspasos.error")
        case .loaded:
            if let periodo = viewModel.periodo {
                Text(Format.monthTitle(periodo))
                    .mirachText(.cuerpoDestacado)
                    .foregroundStyle(Color.Mirach.Base.foreground)
                    .accessibilityAddTraits(.isHeader)
                    .accessibilityIdentifier("traspasos.month")
            }
            if viewModel.sugerencias.isEmpty {
                Text(TraspasosPresentation.empty)
                    .mirachText(.cuerpo)
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
                    .frame(maxWidth: .infinity)
                    .padding(.top, MirachSpacing.l)
                    .accessibilityIdentifier("traspasos.empty")
            } else {
                Text(TraspasosPresentation.intro)
                    .mirachText(.cuerpo)
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
                    .accessibilityIdentifier("traspasos.intro")
                ForEach(viewModel.sugerencias) { pair in
                    PairCard(
                        pair: pair,
                        isSaving: viewModel.savingId == pair.id,
                        isEnabled: !viewModel.isBusy,
                        confirm: { Task { await viewModel.confirm(pair) } },
                        discard: { Task { await viewModel.discard(pair) } }
                    )
                }
            }
        }
    }
}

private extension TraspasosViewModel.Notice {
    var text: String {
        switch self {
        case .confirmed(let text, _), .discarded(let text), .failure(let text): text
        }
    }

    var isFailure: Bool {
        if case .failure = self { true } else { false }
    }

    var hasUndo: Bool {
        if case .confirmed = self { true } else { false }
    }
}

/// «Traspaso confirmado» with «Deshacer», or what went wrong. The icon and the words carry the
/// meaning, not the colour; VoiceOver hears it through the announcement the screen posts.
private struct NoticeStrip: View {
    let notice: TraspasosViewModel.Notice
    let isUndoing: Bool
    let undo: () -> Void

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: MirachSpacing.m) {
            Label(notice.text, systemImage: notice.isFailure ? "exclamationmark.triangle" : "checkmark.circle")
                .mirachText(.etiqueta)
                .foregroundStyle(notice.isFailure ? Color.Mirach.Feedback.errorText : Color.Mirach.Feedback.successText)
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(notice.text)
                .accessibilityIdentifier("traspasos.notice")
            if notice.hasUndo {
                Button(TraspasosPresentation.undo, action: undo)
                    .mirachText(.etiqueta)
                    .foregroundStyle(Color.Mirach.Base.foreground)
                    .frame(minWidth: 44, minHeight: 44)
                    .disabled(isUndoing)
                    .accessibilityIdentifier("traspasos.undo")
            }
        }
        .padding(.horizontal, MirachSpacing.m)
        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
        .background(Color.Mirach.Base.card, in: Rectangle())
        .overlay(Rectangle().strokeBorder(Color.Mirach.Base.border, lineWidth: 1))
    }
}

/// One suggested pair: the amount, where it leaves and where it arrives, and the two decisions.
private struct PairCard: View {
    let pair: TraspasoSugerido
    let isSaving: Bool
    let isEnabled: Bool
    let confirm: () -> Void
    let discard: () -> Void
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(alignment: .leading, spacing: MirachSpacing.s) {
            VStack(alignment: .leading, spacing: MirachSpacing.s) {
                Text(TraspasosPresentation.amount(pair))
                    .mirachText(.cuerpoDestacado)
                    .mirachFigures()
                    .foregroundStyle(Color.Mirach.Base.foreground)
                side(TraspasosPresentation.outgoing(pair), TraspasosPresentation.detail(pair.cargo))
                side(TraspasosPresentation.incoming(pair), TraspasosPresentation.detail(pair.abono))
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(TraspasosPresentation.cardLabel(pair))
            .accessibilityIdentifier("traspasos.card.\(pair.id)")

            if typeSize.isAccessibilitySize {
                VStack(spacing: MirachSpacing.s) { actions }
            } else {
                HStack(spacing: MirachSpacing.s) { actions }
            }
        }
        .padding(MirachSpacing.m)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.Mirach.Base.card, in: Rectangle())
        .overlay(Rectangle().strokeBorder(Color.Mirach.Base.border, lineWidth: 1))
    }

    private func side(_ title: String, _ detail: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title)
                .mirachText(.cuerpo)
                .foregroundStyle(Color.Mirach.Base.foreground)
            Text(detail)
                .mirachText(.etiqueta)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
        }
    }

    @ViewBuilder
    private var actions: some View {
        Button(action: confirm) {
            if isSaving { ProgressView().frame(maxWidth: .infinity) } else {
                Text(TraspasosPresentation.confirm).frame(maxWidth: .infinity)
            }
        }
        .prominentButton()
        .disabled(!isEnabled)
        .accessibilityHint(TraspasosPresentation.confirmHint(pair))
        .accessibilityIdentifier("traspasos.confirm.\(pair.id)")
        Button(action: discard) {
            Text(TraspasosPresentation.discard).frame(maxWidth: .infinity)
        }
        .secondaryButton()
        .disabled(!isEnabled)
        .accessibilityHint(TraspasosPresentation.discardHint(pair))
        .accessibilityIdentifier("traspasos.discard.\(pair.id)")
    }
}

/// The row that leads to screen 25 from another screen: «Revisar 2 traspasos posibles». The host
/// wraps it in the `NavigationLink` of its own stack.
struct TraspasosEntryLabel: View {
    let count: Int
    let identifier: String

    var body: some View {
        HStack(spacing: MirachSpacing.s) {
            Image(systemName: "arrow.left.arrow.right")
                .accessibilityHidden(true)
            Text(TraspasosPresentation.entryTitle(count))
                .mirachText(.etiqueta)
                .frame(maxWidth: .infinity, alignment: .leading)
            Image(systemName: "chevron.right")
                .fontWeight(.semibold)
                .accessibilityHidden(true)
        }
        .foregroundStyle(Color.Mirach.Base.foreground)
        .padding(.horizontal, MirachSpacing.m)
        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
        .background(Color.Mirach.Base.card, in: Rectangle())
        .overlay(Rectangle().strokeBorder(Color.Mirach.Base.border, lineWidth: 1))
        .contentShape(Rectangle())
        .accessibilityIdentifier(identifier)
    }
}
