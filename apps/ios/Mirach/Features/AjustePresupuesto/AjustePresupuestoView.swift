import SwiftUI

/// Where the "Ingreso mensual" row of Perfil leads (screen 48).
struct IngresoMensualRoute: Hashable {}

/// Where the "Inicio del mes" row of Perfil leads (screen 51).
struct InicioMesRoute: Hashable {}

/// "Ingreso mensual" and "Inicio del mes": one value of the budget, read, changed and saved.
struct AjustePresupuestoView: View {
    @State private var viewModel: AjustePresupuestoViewModel
    /// The digits as typed. They are shown through `viewModel.incomeText` in a `Text` over an
    /// invisible field: rewriting a field's own text while typing loses the cursor (see Onboarding).
    @State private var incomeDigits = ""
    @FocusState private var incomeFocused: Bool
    @Environment(\.dismiss) private var dismiss

    init(
        ajuste: AjustePresupuestoViewModel.Ajuste, api: any MirachAPI, onSaved: @escaping @MainActor () -> Void
    ) {
        _viewModel = State(initialValue: AjustePresupuestoViewModel(ajuste: ajuste, api: api, onSaved: onSaved))
    }

    private var isIncome: Bool { viewModel.ajuste == .ingreso }
    private var idPrefix: String { isIncome ? "ingresoMensual" : "inicioMes" }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MirachSpacing.m) {
                content
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(MirachSpacing.l)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color.Mirach.Base.background.ignoresSafeArea(.all))
        .navigationTitle(isIncome ? AjustePresupuestoCopy.incomeRowTitle : AjustePresupuestoCopy.dayRowTitle)
        .navigationBarTitleDisplayMode(.inline)
        .safeAreaInset(edge: .bottom) {
            if viewModel.loadState == .loaded { footer }
        }
        // Runs on appearing, cancelled when the screen goes away; a loaded screen is not reloaded.
        .task { if viewModel.loadState != .loaded { await viewModel.load() } }
        .onChange(of: viewModel.loadState) {
            if viewModel.loadState == .loaded {
                incomeDigits = PesoInput.digits(from: viewModel.incomeText)
            }
        }
        .onChange(of: incomeDigits) { viewModel.setIncomeText(incomeDigits) }
        // Back to where it was opened from; the Resumen reload was requested by the view model.
        .onChange(of: viewModel.saveState) {
            if viewModel.saveState == .saved { dismiss() }
        }
    }

    @ViewBuilder
    private var content: some View {
        switch viewModel.loadState {
        case .loading:
            VStack(spacing: MirachSpacing.m) {
                ProgressView()
                Text(AjustePresupuestoCopy.loading)
                    .mirachText(.cuerpo)
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 48)
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("\(idPrefix).loading")
        case .failed:
            VStack(spacing: MirachSpacing.m) {
                Text(viewModel.loadFailureMessage ?? "")
                    .mirachText(.cuerpo)
                    .multilineTextAlignment(.center)
                    .foregroundStyle(Color.Mirach.Feedback.errorText)
                Button("Reintentar") { Task { await viewModel.load() } }
                    .prominentButton()
                    .accessibilityIdentifier("\(idPrefix).retry")
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 48)
            .accessibilityIdentifier("\(idPrefix).error")
        case .loaded:
            Text(isIncome ? AjustePresupuestoCopy.incomeNote : AjustePresupuestoCopy.dayNote)
                .mirachText(.cuerpo)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("\(idPrefix).note")
            if isIncome { incomeField } else { dayPicker }
        }
    }

    private var incomeField: some View {
        VStack(alignment: .leading, spacing: MirachSpacing.s) {
            Text(AjustePresupuestoCopy.incomeLabel)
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
                            .accessibilityLabel(AjustePresupuestoCopy.incomeLabel)
                            .accessibilityValue(viewModel.income.map(Format.money) ?? "")
                            .accessibilityIdentifier("ingresoMensual.field")
                    }
            }
            .mirachText(.numeroGrande)
            .padding(.vertical, MirachSpacing.s)
            .overlay(alignment: .bottom) {
                Rectangle()
                    .fill(incomeFocused ? Color.Mirach.Base.primary : Color.Mirach.Base.input)
                    .frame(height: incomeFocused ? 2 : 1)
            }
        }
    }

    private var dayPicker: some View {
        VStack(alignment: .leading, spacing: MirachSpacing.s) {
            Picker(
                AjustePresupuestoCopy.dayLabel,
                selection: Binding(get: { viewModel.diaCorte }, set: { viewModel.selectDia($0) })
            ) {
                ForEach(AjustePresupuestoViewModel.dias, id: \.self) { dia in
                    Text("\(dia)").tag(dia)
                }
            }
            .pickerStyle(.wheel)
            .frame(maxWidth: .infinity)
            .background(Color.Mirach.Base.card)
            .overlay { Rectangle().strokeBorder(Color.Mirach.Base.border, lineWidth: 1) }
            .accessibilityIdentifier("inicioMes.picker")
            Text(AjustePresupuestoCopy.dayHint)
                .mirachText(.etiqueta)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
        }
    }

    private var footer: some View {
        VStack(alignment: .leading, spacing: MirachSpacing.s) {
            if let message = viewModel.saveFailureMessage {
                Label(message, systemImage: "exclamationmark.circle")
                    .mirachText(.etiqueta)
                    .foregroundStyle(Color.Mirach.Feedback.errorText)
                    .accessibilityIdentifier("\(idPrefix).saveError")
                PlusRequiredAction(for: message)
            }
            Button {
                Task { await viewModel.save() }
            } label: {
                Group {
                    if viewModel.saveState == .saving { ProgressView() } else { Text("Guardar") }
                }
                .frame(maxWidth: .infinity)
            }
            .prominentButton()
            .disabled(!viewModel.canSave)
            .accessibilityLabel(viewModel.saveState == .saving ? "Guardando" : "Guardar")
            .accessibilityIdentifier("\(idPrefix).save")
        }
        .padding(MirachSpacing.l)
        .background(Color.Mirach.Base.background)
    }
}
