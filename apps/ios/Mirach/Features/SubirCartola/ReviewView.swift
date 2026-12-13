import SwiftUI

/// `revisando`: every row of the statement with its classification, grouped by bucket and
/// category. Tapping an editable row opens a sheet to choose another category.
struct ReviewView: View {
    let viewModel: SubirCartolaViewModel
    let preview: CartolaPreview
    let onDiscard: () -> Void

    @State private var editingRow: CartolaRow?
    @AccessibilityFocusState private var noticeFocused: Bool
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let catalog = viewModel.loadedCatalog
        let sections = ReviewPresentation.sections(rows: preview.filas, edits: viewModel.edits, catalog: catalog)
        ScrollView {
            // Lazy: a statement can have hundreds of rows, only the visible ones are built.
            LazyVStack(alignment: .leading, spacing: 0, pinnedViews: [.sectionHeaders]) {
                header
                    .padding(.bottom, 12)
                notices
                ForEach(sections) { section in
                    Section {
                        ForEach(section.rows) { row in
                            ReviewRow(
                                row: row,
                                classification: ReviewPresentation.classification(
                                    of: row, edit: viewModel.edits[row.rowIndex], catalog: catalog
                                ),
                                isEdited: viewModel.edits[row.rowIndex] != nil,
                                // No catalog (reloading or failed): nothing to choose from yet.
                                onEdit: !row.isEditable || catalog == nil || viewModel.previewRefresh == .updating ? nil : { editingRow = row }
                            )
                            Divider().overlay(Color.Mirach.Base.border)
                        }
                    } header: {
                        SectionHeader(section: section)
                    }
                }
            }
            .padding(.horizontal, MirachSpacing.l)
            .padding(.top, MirachSpacing.m)
            .padding(.bottom, MirachSpacing.s)
        }
        .background(Color.Mirach.Base.background.ignoresSafeArea(.all))
        .safeAreaInset(edge: .bottom, spacing: 0) { actions }
        .sheet(item: $editingRow) { row in
            CategorySheet(
                summaryTitle: row.descripcion,
                summaryDetail: "\(Format.shortDate(row.fecha)) · \(row.amountText)",
                catalog: catalog ?? CatalogoCategorias(categorias: []),
                selectedID: viewModel.edits[row.rowIndex] ?? row.sugerido?.categoriaId,
                idPrefix: "review",
                notice: nil,
                isBusy: false,
                createdCount: viewModel.createdCategoryCount,
                onSelect: { id in
                    viewModel.choose(id, forRow: row.rowIndex)
                    editingRow = nil
                },
                createForm: {
                    NewCategoryForm(
                        initialPattern: row.descripcion,
                        errors: viewModel.categoryFormErrors,
                        isCreating: viewModel.isCreatingCategory,
                        onAppear: { viewModel.resetCategoryForm() },
                        onCreate: { new in Task { await viewModel.createCategory(new, forRow: row.rowIndex) } },
                        offersIcon: true
                    )
                }
            )
        }
        // A category was created from the sheet: it is no longer needed.
        .onChange(of: viewModel.createdCategoryCount) { editingRow = nil }
        // In the bar, not under "Confirmar": it frees room for rows and is hard to hit by accident.
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button("Descartar", role: .destructive, action: onDiscard)
                    .accessibilityIdentifier("review.discard")
            }
        }
        .onChange(of: viewModel.reviewNotice) { noticeFocused = viewModel.reviewNotice != nil }
        .onChange(of: viewModel.reviewInfo) { noticeFocused = viewModel.reviewInfo != nil }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("\(preview.banco) · \(preview.tipoCuenta)")
                .mirachText(.cuerpoDestacado)
                .foregroundStyle(Color.Mirach.Base.foreground)
            Text("Revisa las filas y confirma para importar. Nada se ha guardado aún.")
                .mirachText(.etiqueta)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
        }
        // At accessibility sizes the rows are the content: keep the header from filling the
        // first screen (still large, and it scrolls away with the list).
        .dynamicTypeSize(...(typeSize.isAccessibilitySize ? .accessibility1 : .accessibility5))
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("review.header")
    }

    @ViewBuilder
    private var notices: some View {
        if let notice = viewModel.reviewNotice {
            Text(notice)
                .mirachText(.cuerpo)
                .foregroundStyle(Color.Mirach.Feedback.errorText)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.bottom, 12)
                .accessibilityFocused($noticeFocused)
                .accessibilityIdentifier("review.notice")
        }
        previewRefreshNotice
        switch viewModel.catalog {
        case .loaded: EmptyView()
        case .loading:
            Label("Cargando categorías…", systemImage: "arrow.triangle.2.circlepath")
                .mirachText(.etiqueta)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
                .padding(.bottom, 12)
                .accessibilityIdentifier("review.catalogLoading")
        case .failed:
            VStack(alignment: .leading, spacing: 8) {
                Text("No pudimos cargar las categorías.")
                    .mirachText(.cuerpo)
                    .foregroundStyle(Color.Mirach.Feedback.errorText)
                Button("Reintentar") { Task { await viewModel.retryCatalog() } }
                    .secondaryButton()
                    .accessibilityIdentifier("review.catalogRetry")
            }
            .padding(.bottom, 12)
        }
    }

    /// After creating a category: the repeated preview in progress, its result or its failure.
    @ViewBuilder
    private var previewRefreshNotice: some View {
        switch viewModel.previewRefresh {
        case .updating:
            Label(SubirCartolaViewModel.updatingPreviewMessage, systemImage: "arrow.triangle.2.circlepath")
                .mirachText(.etiqueta)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
                .padding(.bottom, 12)
                .accessibilityFocused($noticeFocused)
                .accessibilityIdentifier("review.updating")
        case .failed(let name):
            VStack(alignment: .leading, spacing: 8) {
                Text(SubirCartolaViewModel.refreshFailedMessage(name: name))
                    .mirachText(.cuerpo)
                    .foregroundStyle(Color.Mirach.Feedback.errorText)
                Button("Reintentar") { Task { await viewModel.retryPreviewRefresh() } }
                    .secondaryButton()
                    .accessibilityIdentifier("review.refreshRetry")
            }
            .padding(.bottom, 12)
            .accessibilityIdentifier("review.refreshFailed")
        case .idle:
            if let info = viewModel.reviewInfo {
                Text(info)
                    .mirachText(.cuerpo)
                    .foregroundStyle(Color.Mirach.Base.foreground)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.bottom, 12)
                    .accessibilityFocused($noticeFocused)
                    .accessibilityIdentifier("review.info")
            }
        }
    }

    private var actions: some View {
        VStack(spacing: MirachSpacing.s) {
            Button { Task { await viewModel.confirm() } } label: {
                Text(confirmTitle).frame(maxWidth: .infinity)
            }
            .prominentButton()
            .disabled(viewModel.loadedCatalog == nil || viewModel.previewRefresh == .updating)
            .accessibilityIdentifier("review.confirm")
        }
        .padding(.horizontal, MirachSpacing.l)
        .padding(.vertical, MirachSpacing.m)
        .frame(maxWidth: .infinity)
        // The pinned bar must not eat the screen at accessibility sizes.
        .dynamicTypeSize(...(typeSize.isAccessibilitySize ? .accessibility1 : .accessibility5))
        // Opaque, so the rows scroll under it without showing through.
        .background(Color.Mirach.Base.background.ignoresSafeArea(.all))
        .overlay(alignment: .top) { Divider().overlay(Color.Mirach.Base.border) }
    }

    private var confirmTitle: String {
        switch viewModel.edits.count {
        case 0: "Confirmar"
        case 1: "Confirmar (1 cambio)"
        case let count: "Confirmar (\(count) cambios)"
        }
    }
}

/// «Necesidades · Supermercado» with the bucket swatch; pinned while its rows scroll.
private struct SectionHeader: View {
    let section: ReviewPresentation.Section
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        HStack(spacing: 8) {
            if let bucket = section.bucket {
                // The color is a fill; the name next to it is the real label.
                Rectangle().fill(bucket.fill).frame(width: 14, height: 14).accessibilityHidden(true)
            }
            Text(section.title)
                .mirachText(.cuerpoDestacado)
                .foregroundStyle(Color.Mirach.Base.foreground)
            Spacer(minLength: 0)
            Text(String(section.rows.count))
                .mirachText(.etiqueta)
                .mirachFigures()
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
        }
        .padding(.vertical, 8)
        .frame(maxWidth: .infinity, alignment: .leading)
        // Pinned while scrolling: capped at accessibility sizes so it does not eat the list.
        .dynamicTypeSize(...(typeSize.isAccessibilitySize ? .accessibility1 : .accessibility5))
        .background(Color.Mirach.Base.background)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
        .accessibilityIdentifier("review.section.\(section.id)")
    }
}

/// One statement row. Duplicates are not buttons: they say «Ya cargado» and do nothing.
private struct ReviewRow: View {
    let row: CartolaRow
    let classification: ReviewPresentation.Classification
    let isEdited: Bool
    /// `nil` when the row cannot be edited.
    let onEdit: (() -> Void)?
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        if let onEdit {
            Button(action: onEdit) { content }
                .buttonStyle(.plain)
                .accessibilityHint("Toca para cambiar la categoría")
                .accessibilityAddTraits(.isButton)
                .modifier(RowAccessibility(row: row, detail: detail, id: row.rowIndex))
        } else {
            content.modifier(RowAccessibility(row: row, detail: detail, id: row.rowIndex))
        }
    }

    private var content: some View {
        Group {
            if typeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: 4) {
                    description
                    amount
                    subtitle
                }
            } else {
                VStack(alignment: .leading, spacing: 4) {
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        description
                        Spacer(minLength: 8)
                        amount
                    }
                    subtitle
                }
            }
        }
        .padding(.vertical, 10)
        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
        .contentShape(Rectangle())
    }

    private var description: some View {
        Text(row.descripcion)
            .mirachText(.cuerpo)
            .lineLimit(2)
            .foregroundStyle(row.esDuplicado ? Color.Mirach.Base.mutedForeground : Color.Mirach.Base.foreground)
    }

    private var amount: some View {
        Text(row.amountText)
            .mirachText(.cuerpoDestacado)
            .mirachFigures()
            .lineLimit(1)
            .minimumScaleFactor(0.6)
            .foregroundStyle(row.cargo != 0 ? Color.Mirach.Feedback.expenseText : Color.Mirach.Base.foreground)
    }

    /// Date, classification and marks. One line normally; stacked at accessibility sizes so
    /// nothing is squeezed into a narrow column and hyphenated mid-word.
    @ViewBuilder
    private var subtitle: some View {
        if typeSize.isAccessibilitySize {
            VStack(alignment: .leading, spacing: 2) {
                Text(Format.shortDate(row.fecha))
                subtitleDetail
            }
            // Wrap at word boundaries instead of truncating.
            .fixedSize(horizontal: false, vertical: true)
            .mirachText(.etiqueta)
            .foregroundStyle(Color.Mirach.Base.mutedForeground)
        } else {
            HStack(spacing: 6) {
                Text(Format.shortDate(row.fecha))
                Text("·")
                subtitleDetail
                if row.isEditable {
                    Spacer(minLength: 0)
                    Image(systemName: "chevron.right").font(.mirach(.footnote)).accessibilityHidden(true)
                }
            }
            .mirachText(.etiqueta)
            .foregroundStyle(Color.Mirach.Base.mutedForeground)
        }
    }

    @ViewBuilder
    private var subtitleDetail: some View {
        if row.esDuplicado {
            Label("Ya cargado", systemImage: "checkmark.circle")
        } else if row.esIngreso {
            Text(ReviewPresentation.incomeTitle)
        } else {
            Text(classification.text)
            if isEdited { Label("Editada", systemImage: "pencil").labelStyle(.titleAndIcon) }
        }
    }

    private var detail: String {
        if row.esDuplicado { return "Ya cargado, no se puede editar" }
        if row.esIngreso { return "\(ReviewPresentation.incomeTitle), no se puede editar" }
        return classification.text + (isEdited ? ", editada" : "")
    }
}

/// One VoiceOver element per row: description, amount, date and classification.
private struct RowAccessibility: ViewModifier {
    let row: CartolaRow
    let detail: String
    let id: Int

    func body(content: Content) -> some View {
        content
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("\(row.descripcion). \(row.spokenAmount). \(Format.shortDate(row.fecha)). \(detail)")
            .accessibilityIdentifier("review.row.\(id)")
    }
}

/// The modal sheet: every category of the catalog, grouped by bucket. Shared by the review of a
/// statement and the bucket detail; `idPrefix` keeps their accessibility identifiers apart.
struct CategorySheet<CreateForm: View>: View {
    /// What is being classified, so the sheet makes sense without the list behind it.
    let summaryTitle: String
    let summaryDetail: String
    let catalog: CatalogoCategorias
    let selectedID: String?
    let idPrefix: String
    /// A failed attempt, shown above the list.
    let notice: String?
    /// A move is being sent: nothing can be chosen meanwhile.
    let isBusy: Bool
    /// Grows with every category created: the form closes when it changes.
    let createdCount: Int
    let onSelect: (String) -> Void
    /// Pinned under the list (the bucket detail's «Aplicar a “…”» and «Guardar»); `nil` shows nothing.
    var footer: AnyView? = nil
    /// «Crear categoría» on top of the list. The form of a manual movement only picks.
    var offersCreation = true
    @ViewBuilder let createForm: () -> CreateForm
    @Environment(\.dismiss) private var dismiss
    @State private var showingForm = false

    var body: some View {
        NavigationStack {
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 0) {
                    if let notice {
                        Text(notice)
                            .mirachText(.cuerpo)
                            .foregroundStyle(Color.Mirach.Feedback.errorText)
                            .padding(.bottom, MirachSpacing.m)
                            .accessibilityIdentifier("\(idPrefix).sheet.notice")
                        PlusRequiredAction(for: notice).padding(.bottom, MirachSpacing.m)
                    }
                    if offersCreation {
                        Button { showingForm = true } label: {
                            HStack {
                                Label("Crear categoría", systemImage: "plus")
                                    .mirachText(.cuerpo)
                                    .foregroundStyle(Color.Mirach.Base.foreground)
                                Spacer()
                                Image(systemName: "chevron.right")
                                    .mirachText(.etiqueta)
                                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
                                    .accessibilityHidden(true)
                            }
                            .frame(minHeight: 44)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .modifier(RowDivider())
                        .accessibilityIdentifier("\(idPrefix).create")
                    }
                    ForEach(catalog.groups, id: \.bucket) { group in
                        HStack(spacing: 8) {
                            Rectangle().fill(group.bucket.fill).frame(width: 14, height: 14).accessibilityHidden(true)
                            Text(group.bucket.label)
                        }
                        .mirachText(.cuerpoDestacado)
                        .foregroundStyle(Color.Mirach.Base.foreground)
                        .padding(.top, MirachSpacing.l)
                        .padding(.bottom, MirachSpacing.s)
                        .accessibilityElement(children: .combine)
                        .accessibilityAddTraits(.isHeader)
                        if group.categorias.isEmpty {
                            Text("Sin categorías")
                                .mirachText(.cuerpo)
                                .foregroundStyle(Color.Mirach.Base.mutedForeground)
                                .frame(minHeight: 44, alignment: .leading)
                        }
                        ForEach(group.categorias) { category in
                            Button { onSelect(category.id) } label: {
                                HStack {
                                    Text(category.nombre).mirachText(.cuerpo).foregroundStyle(Color.Mirach.Base.foreground)
                                    Spacer()
                                    if category.id == selectedID {
                                        Image(systemName: "checkmark")
                                            .foregroundStyle(Color.Mirach.Base.foreground)
                                            .accessibilityHidden(true)
                                    }
                                }
                                .frame(minHeight: 44)
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                            .modifier(RowDivider())
                            .accessibilityAddTraits(category.id == selectedID ? .isSelected : [])
                            .accessibilityIdentifier("\(idPrefix).category.\(category.id)")
                        }
                    }
                }
                .padding(.horizontal, MirachSpacing.l)
                .padding(.vertical, MirachSpacing.m)
            }
            .background(Color.Mirach.Base.background.ignoresSafeArea(.all))
            .disabled(isBusy)
            .overlay { if isBusy { ProgressView().controlSize(.large).accessibilityLabel("Moviendo el movimiento") } }
            .safeAreaInset(edge: .top, spacing: 0) { rowSummary }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                if let footer {
                    footer
                        .padding(MirachSpacing.m)
                        .frame(maxWidth: .infinity)
                        .background(Color.Mirach.Base.card)
                        .overlay(alignment: .top) { Divider().overlay(Color.Mirach.Base.border) }
                        .disabled(isBusy)
                }
            }
            .navigationTitle("Categoría")
            .navigationBarTitleDisplayMode(.inline)
            .navigationDestination(isPresented: $showingForm) { createForm() }
            .onChange(of: createdCount) { showingForm = false }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancelar") { dismiss() }
                        .disabled(isBusy)
                        .accessibilityIdentifier("\(idPrefix).sheet.cancel")
                }
            }
        }
        // Full height: the "Crear categoría" form lives inside this sheet and needs the room.
        .presentationDetents([.large])
        .accessibilityIdentifier("\(idPrefix).sheet")
    }

    private var rowSummary: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(summaryTitle).mirachText(.cuerpoDestacado).lineLimit(2)
            Text(summaryDetail)
                .mirachText(.etiqueta)
                .mirachFigures()
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
        }
        .foregroundStyle(Color.Mirach.Base.foreground)
        .padding(MirachSpacing.m)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.Mirach.Base.card)
        .overlay(alignment: .bottom) { Divider().overlay(Color.Mirach.Base.border) }
        .accessibilityElement(children: .combine)
    }
}

/// The hairline under a row of a list, Figma «Fila» (border/default).
private struct RowDivider: ViewModifier {
    func body(content: Content) -> some View {
        content.overlay(alignment: .bottom) { Rectangle().fill(Color.Mirach.Base.border).frame(height: 1) }
    }
}
