import SwiftUI

/// How the person left the last step.
enum OnboardingExit {
    /// «Subir cartola»: the app opens the upload flow of the Agregar tab.
    case uploadStatement
    /// «Ahora no»: the app opens on Inicio, with its empty state.
    case later
}

/// The first-use onboarding: income, profile and the invitation to upload the first statement.
/// Shown instead of the tabs until the person leaves the last step.
struct OnboardingView: View {
    @State private var viewModel: OnboardingViewModel
    @FocusState private var incomeFocused: Bool
    /// The digits as typed. They are shown through `viewModel.incomeText` in a `Text` over an
    /// invisible `TextField`: a field whose text is rewritten while typing (to add the thousands
    /// separator) loses the caret and drops digits.
    @State private var incomeDigits = ""
    private let onFinish: @MainActor (OnboardingExit) -> Void

    init(api: any MirachAPI, onFinish: @escaping @MainActor (OnboardingExit) -> Void) {
        _viewModel = State(initialValue: OnboardingViewModel(api: api))
        self.onFinish = onFinish
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MirachSpacing.l) {
                topBar
                switch viewModel.step {
                case .ingreso: incomeStep
                case .perfil: profileStep
                case .cartola: statementStep
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(MirachSpacing.l)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color.Mirach.Base.background.ignoresSafeArea(.all))
        .safeAreaInset(edge: .bottom) { footer }
        // Read once, early: the profile step opens with the stored profile already selected.
        .task {
            viewModel.begin()
            await viewModel.loadProfile()
        }
        .onChange(of: viewModel.step, initial: true) {
            incomeDigits = PesoInput.digits(from: viewModel.incomeText)
            incomeFocused = viewModel.step == .ingreso
        }
        .onChange(of: incomeDigits) { viewModel.setIncomeText(incomeDigits) }
    }

    /// Back on the leading edge, the progress on the trailing one.
    private var topBar: some View {
        HStack {
            if viewModel.step != .ingreso {
                Button(action: viewModel.back) {
                    Label(OnboardingViewModel.Copy.back, systemImage: "chevron.left")
                        .mirachText(.cuerpo)
                        .frame(minHeight: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .foregroundStyle(Color.Mirach.Base.primary)
                .disabled(!viewModel.canGoBack)
                .accessibilityIdentifier("onboarding.back")
            }
            Spacer(minLength: 0)
            Text(OnboardingViewModel.Copy.progress(viewModel.step))
                .mirachText(.etiqueta)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
                .accessibilityIdentifier("onboarding.progress")
        }
        .frame(minHeight: 44)
    }

    private func heading(_ title: String, _ text: String, id: String) -> some View {
        VStack(alignment: .leading, spacing: MirachSpacing.s) {
            Text(title)
                .mirachText(.titulo)
                .foregroundStyle(Color.Mirach.Base.foreground)
                .accessibilityAddTraits(.isHeader)
                .accessibilityIdentifier(id)
            Text(text)
                .mirachText(.cuerpo)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
        }
        .fixedSize(horizontal: false, vertical: true)
    }

    // MARK: steps

    @ViewBuilder
    private var incomeStep: some View {
        heading(OnboardingViewModel.Copy.incomeTitle, OnboardingViewModel.Copy.incomeText, id: "onboarding.income.title")
        VStack(alignment: .leading, spacing: MirachSpacing.s) {
            Text(OnboardingViewModel.Copy.incomeLabel)
                .mirachText(.etiqueta)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
                .accessibilityHidden(true)
            HStack(alignment: .firstTextBaseline, spacing: MirachSpacing.s) {
                Text("$")
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
                    .accessibilityHidden(true)
                Text(viewModel.incomeText.isEmpty ? "0" : viewModel.incomeText)
                    .foregroundStyle(
                        viewModel.incomeText.isEmpty ? Color.Mirach.Base.mutedForeground : Color.Mirach.Base.foreground
                    )
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .accessibilityHidden(true)
                    .overlay {
                        // Invisible but still the thing that is tapped, focused and read aloud.
                        TextField("", text: $incomeDigits)
                            .keyboardType(.numberPad)
                            .focused($incomeFocused)
                            .foregroundStyle(.clear)
                            .tint(.clear)
                            .accessibilityLabel(OnboardingViewModel.Copy.incomeLabel)
                            .accessibilityValue(viewModel.income.map(Format.money) ?? "")
                            .accessibilityIdentifier("onboarding.income.field")
                    }
            }
            .mirachText(.numeroGrande)
            .padding(.vertical, MirachSpacing.s)
            // The amount sits on a strong rule, like a figure on a ledger line.
            .overlay(alignment: .bottom) {
                Rectangle()
                    .fill(incomeFocused ? Color.Mirach.Base.primary : Color.Mirach.Base.input)
                    .frame(height: incomeFocused ? 2 : 1)
            }
        }
    }

    @ViewBuilder
    private var profileStep: some View {
        heading(OnboardingViewModel.Copy.profileTitle, OnboardingViewModel.Copy.profileText, id: "onboarding.profile.title")
        VStack(spacing: MirachSpacing.m) {
            ForEach(PerfilPredefinido.allCases, id: \.self) { perfil in
                PerfilCard(perfil: perfil, isSelected: viewModel.selection == perfil) {
                    viewModel.select(perfil)
                }
            }
        }
    }

    private var statementStep: some View {
        heading(OnboardingViewModel.Copy.statementTitle, OnboardingViewModel.Copy.statementText, id: "onboarding.statement.title")
    }

    // MARK: actions

    private var footer: some View {
        VStack(alignment: .leading, spacing: MirachSpacing.s) {
            switch viewModel.step {
            case .ingreso:
                Button(OnboardingViewModel.Copy.next, action: viewModel.continueWithIncome)
                    .prominentButton()
                    .disabled(!viewModel.canContinueWithIncome)
                    .accessibilityIdentifier("onboarding.income.continue")
                Button(OnboardingViewModel.Copy.incomeSkip, action: viewModel.skipIncome)
                    .secondaryButton()
                    .accessibilityIdentifier("onboarding.income.skip")
            case .perfil:
                if let message = viewModel.saveFailureMessage {
                    Label(message, systemImage: "exclamationmark.circle")
                        .mirachText(.etiqueta)
                        .foregroundStyle(Color.Mirach.Feedback.errorText)
                        .accessibilityIdentifier("onboarding.profile.error")
                }
                Button {
                    Task { await viewModel.saveAndContinue() }
                } label: {
                    Group {
                        if viewModel.saveState == .saving { ProgressView() } else { Text(OnboardingViewModel.Copy.next) }
                    }
                    .frame(maxWidth: .infinity)
                }
                .prominentButton()
                .disabled(!viewModel.canContinueWithProfile)
                .accessibilityLabel(viewModel.saveState == .saving ? "Guardando" : OnboardingViewModel.Copy.next)
                .accessibilityIdentifier("onboarding.profile.continue")
            case .cartola:
                Button(OnboardingViewModel.Copy.statementUpload) { onFinish(.uploadStatement) }
                    .prominentButton()
                    .accessibilityIdentifier("onboarding.statement.upload")
                Button(OnboardingViewModel.Copy.statementLater) { onFinish(.later) }
                    .secondaryButton()
                    .accessibilityIdentifier("onboarding.statement.later")
            }
        }
        .padding(MirachSpacing.l)
        .background(Color.Mirach.Base.background)
    }
}
