import SwiftUI

/// Screens 07 and 41 (the form for an expense or an income, 42 with a date error) and 43 (the summary
/// before saving). Owns its view model: a new visit starts from an empty form.
struct RegistroManualView: View {
    @State private var viewModel: RegistroManualViewModel
    @State private var choosingCategory = false
    /// What the amount field holds: only digits. The view model keeps the grouped text.
    @State private var montoDigits = ""
    @FocusState private var focus: RegistroManualViewModel.Field?
    private let api: any MirachAPI

    init(api: any MirachAPI, onSaved: @escaping @MainActor (String) -> Void) {
        self.api = api
        _viewModel = State(initialValue: RegistroManualViewModel(api: api, onSaved: onSaved))
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MirachSpacing.l) {
                switch viewModel.step {
                case .formulario: form
                case .resumen: summary
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, MirachSpacing.l)
            .padding(.vertical, MirachSpacing.m)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color.Mirach.Base.background.ignoresSafeArea(.all))
        .navigationTitle("Registrar a mano")
        .navigationBarTitleDisplayMode(.inline)
        .task { await viewModel.loadCatalog() }
        .onChange(of: montoDigits) { viewModel.setMonto(montoDigits) }
        // A mark the person has to hear about: the first one, in the order of the form.
        .onChange(of: viewModel.fieldErrors) {
            if let text = firstError { AccessibilityNotification.Announcement(text).post() }
        }
        .sheet(isPresented: $choosingCategory) { categorySheet }
    }

    private var firstError: String? {
        let order: [RegistroManualViewModel.Field] = [.monto, .fecha, .descripcion, .categoria]
        return order.lazy.compactMap { viewModel.fieldErrors[$0] }.first
    }

    // MARK: form (07, 41, 42)

    @ViewBuilder
    private var form: some View {
        TipoControl(selection: $viewModel.tipo)
        field("Monto", error: .monto) {
            HStack(spacing: MirachSpacing.s) {
                Text("$").foregroundStyle(Color.Mirach.Base.mutedForeground).accessibilityHidden(true)
                // The grouped amount is what shows; the field on top holds the digits and is what is
                // tapped, focused and read aloud (like the income of the onboarding).
                Text(viewModel.montoText.isEmpty ? "0" : viewModel.montoText)
                    .foregroundStyle(
                        viewModel.montoText.isEmpty ? Color.Mirach.Base.mutedForeground : Color.Mirach.Base.foreground
                    )
                    .lineLimit(1)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .accessibilityHidden(true)
                    .overlay {
                        TextField("", text: $montoDigits)
                            .keyboardType(.numberPad)
                            .focused($focus, equals: .monto)
                            .foregroundStyle(.clear)
                            .tint(.clear)
                            .accessibilityLabel("Monto en pesos")
                            .accessibilityValue(viewModel.monto.map(Format.money) ?? "")
                            .accessibilityIdentifier("manual.monto")
                    }
            }
            .mirachField(isError: viewModel.fieldErrors[.monto] != nil)
            .contentShape(Rectangle())
            .onTapGesture { focus = .monto }
        }
        field("Fecha", error: .fecha) {
            DatePicker(
                "Fecha", selection: $viewModel.fecha, in: ...viewModel.latestDate, displayedComponents: .date
            )
            .labelsHidden()
            .environment(\.locale, Locale(identifier: "es_CL"))
            .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            .accessibilityLabel("Fecha del movimiento")
            .accessibilityIdentifier("manual.fecha")
        }
        field("Descripción", error: .descripcion) {
            TextField("Por ejemplo, almuerzo", text: $viewModel.descripcion)
                .focused($focus, equals: .descripcion)
                .submitLabel(.done)
                .mirachField(isError: viewModel.fieldErrors[.descripcion] != nil)
                .accessibilityIdentifier("manual.descripcion")
        }
        if viewModel.tipo == .gasto { categoryField }
        Button("Continuar") {
            focus = nil
            viewModel.review()
        }
        .prominentButton()
        .accessibilityIdentifier("manual.continuar")
    }

    private func field<Content: View>(
        _ title: String, error: RegistroManualViewModel.Field, @ViewBuilder content: () -> Content
    ) -> some View {
        VStack(alignment: .leading, spacing: MirachSpacing.s) {
            Text(title)
                .mirachText(.etiqueta)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
                .accessibilityHidden(true)
            content()
            if let text = viewModel.fieldErrors[error] {
                Text(text)
                    .mirachText(.etiqueta)
                    .foregroundStyle(Color.Mirach.Feedback.errorText)
                    .accessibilityIdentifier("manual.error.\(identifier(error))")
            }
        }
    }

    private func identifier(_ field: RegistroManualViewModel.Field) -> String {
        switch field {
        case .fecha: "fecha"
        case .descripcion: "descripcion"
        case .monto: "monto"
        case .categoria: "categoria"
        }
    }

    @ViewBuilder
    private var categoryField: some View {
        field("Categoría", error: .categoria) {
            switch viewModel.catalog {
            case .idle, .loading:
                ProgressView("Cargando categorías…")
                    .mirachText(.cuerpo)
                    .accessibilityIdentifier("manual.categoriaCargando")
            case .failed:
                VStack(alignment: .leading, spacing: MirachSpacing.s) {
                    Text("No pudimos cargar las categorías.")
                        .mirachText(.cuerpo)
                        .foregroundStyle(Color.Mirach.Feedback.errorText)
                    Button("Reintentar") { Task { await viewModel.loadCatalog() } }
                        .secondaryButton()
                        .accessibilityIdentifier("manual.categoriaReintentar")
                }
            case .loaded:
                Button { choosingCategory = true } label: {
                    HStack {
                        Text(viewModel.categoria.map { "\($0.nombre) · \($0.bucket.label)" } ?? "Elegir categoría")
                            .foregroundStyle(
                                viewModel.categoria == nil ? Color.Mirach.Base.mutedForeground : Color.Mirach.Base.foreground
                            )
                        Spacer(minLength: 0)
                        Image(systemName: "chevron.right")
                            .foregroundStyle(Color.Mirach.Base.mutedForeground)
                            .accessibilityHidden(true)
                    }
                    .mirachField(isError: viewModel.fieldErrors[.categoria] != nil)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Categoría")
                .accessibilityValue(viewModel.categoria.map { "\($0.nombre), \($0.bucket.label)" } ?? "Sin elegir")
                .accessibilityIdentifier("manual.categoria")
            }
        }
    }

    @ViewBuilder
    private var categorySheet: some View {
        if case .loaded(let catalog) = viewModel.catalog {
            CategorySheet(
                summaryTitle: viewModel.trimmedDescription.isEmpty ? "Elegir categoría" : viewModel.trimmedDescription,
                summaryDetail: viewModel.monto.map(Format.money) ?? "Gasto",
                catalog: catalog,
                selectedID: viewModel.categoria?.id,
                idPrefix: "manual",
                notice: nil,
                isBusy: false,
                createdCount: 0,
                onSelect: { id in
                    viewModel.choose(categoryId: id)
                    choosingCategory = false
                },
                offersCreation: false,
                createForm: { EmptyView() }
            )
        }
    }

    // MARK: summary (43)

    @ViewBuilder
    private var summary: some View {
        Text("Revisa antes de guardar")
            .mirachText(.titulo)
            .foregroundStyle(Color.Mirach.Base.foreground)
            .accessibilityAddTraits(.isHeader)
            .accessibilityIdentifier("manual.resumen.titulo")
        VStack(spacing: 0) {
            summaryRow("Tipo", viewModel.tipo == .gasto ? "Gasto" : "Ingreso")
            summaryRow("Monto", viewModel.monto.map(Format.money) ?? "", id: "manual.resumen.monto")
            summaryRow("Fecha", Format.dayMonthYear(viewModel.fecha))
            summaryRow("Descripción", viewModel.trimmedDescription, id: "manual.resumen.descripcion")
            if viewModel.tipo == .gasto, let category = viewModel.categoria {
                summaryRow("Categoría", "\(category.nombre) · \(category.bucket.label)")
            }
        }
        .overlay(Rectangle().strokeBorder(Color.Mirach.Base.border, lineWidth: 1))
        if let notice = viewModel.notice {
            Text(notice)
                .mirachText(.cuerpo)
                .foregroundStyle(Color.Mirach.Feedback.errorText)
                .accessibilityIdentifier("manual.notice")
            PlusRequiredAction(for: notice)
        }
        Button {
            Task { await viewModel.confirm() }
        } label: {
            if viewModel.isSaving {
                ProgressView().accessibilityLabel("Guardando")
            } else {
                Text("Guardar")
            }
        }
        .prominentButton()
        .disabled(viewModel.isSaving)
        .accessibilityIdentifier("manual.guardar")
        Button("Editar") { viewModel.edit() }
            .secondaryButton()
            .disabled(viewModel.isSaving)
            .accessibilityIdentifier("manual.editar")
    }

    private func summaryRow(_ title: String, _ value: String, id: String? = nil) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: MirachSpacing.m) {
            Text(title)
                .mirachText(.etiqueta)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
            Spacer(minLength: MirachSpacing.m)
            Text(value)
                .mirachText(.cuerpoDestacado)
                .mirachFigures()
                .foregroundStyle(Color.Mirach.Base.foreground)
                .multilineTextAlignment(.trailing)
        }
        .padding(MirachSpacing.m)
        .frame(maxWidth: .infinity, minHeight: 44)
        .overlay(alignment: .bottom) { Rectangle().fill(Color.Mirach.Base.border).frame(height: 1) }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(title): \(value)")
        .accessibilityIdentifier(id ?? "manual.resumen.\(title)")
    }
}

/// «Gasto» / «Ingreso»: the segmented control of the catalog with two options.
private struct TipoControl: View {
    @Binding var selection: RegistroManualViewModel.Tipo

    var body: some View {
        HStack(spacing: 0) {
            option("Gasto", .gasto, id: "manual.tipo.gasto")
            option("Ingreso", .ingreso, id: "manual.tipo.ingreso")
        }
        .overlay(Rectangle().strokeBorder(Color.Mirach.Base.input, lineWidth: 1))
    }

    private func option(_ title: String, _ value: RegistroManualViewModel.Tipo, id: String) -> some View {
        let isSelected = selection == value
        return Button { selection = value } label: {
            Text(title)
                .mirachText(.cuerpoDestacado)
                .foregroundStyle(isSelected ? Color.Mirach.Base.primaryForeground : Color.Mirach.Base.foreground)
                .frame(maxWidth: .infinity, minHeight: 44)
                .background(isSelected ? Color.Mirach.Base.primary : Color.clear)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
        .accessibilityIdentifier(id)
    }
}
