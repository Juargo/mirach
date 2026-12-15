import SwiftUI

/// "Resumen del mes": the signed-in home. Opens the bucket detail and the month's incomes.
struct ResumenView: View {
    let versionViewModel: ApiVersionViewModel
    /// Changing it reloads the month (a statement was just imported).
    let reloadToken: Int
    /// Changes whenever the catalog was written anywhere: the month is read again, keeping the
    /// month on screen.
    let catalogRevision: Int
    /// A category opened from a bucket detail may write the catalog: the shell tells every screen.
    let onCatalogChange: @MainActor () -> Void
    /// «Tu cartola de {banco} está lista» while a preview waits in the upload flow of the Agregar tab; `nil` otherwise.
    let readyNotice: String?
    /// "Subir cartola" in the empty state: the shell opens the upload flow of the Agregar tab.
    let onUploadStatement: () -> Void
    /// `nil` leaves the PLA-09 notice without its link.
    let planes: PlanesAccess?
    /// The id of the last confirmed import: the «¿Te sirvió este resumen?» card asks once for it.
    let confirmedIngestaId: String?
    @State private var showingPlanes = false
    @State private var viewModel: ResumenViewModel
    @State private var loadedToken: Int?
    private let api: any MirachAPI

    init(
        api: any MirachAPI, versionViewModel: ApiVersionViewModel,
        reloadToken: Int = 0, catalogRevision: Int = 0,
        onCatalogChange: @escaping @MainActor () -> Void = {}, readyNotice: String? = nil,
        onUploadStatement: @escaping () -> Void = {},
        planes: PlanesAccess? = nil,
        confirmedIngestaId: String? = nil,
        handledStore: any TeSirvioHandledStore = InMemoryTeSirvioHandledStore()
    ) {
        self.api = api
        self.versionViewModel = versionViewModel
        self.reloadToken = reloadToken
        self.catalogRevision = catalogRevision
        self.onCatalogChange = onCatalogChange
        self.readyNotice = readyNotice
        self.onUploadStatement = onUploadStatement
        self.planes = planes
        self.confirmedIngestaId = confirmedIngestaId
        _viewModel = State(initialValue: ResumenViewModel(api: api, handledStore: handledStore))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    if let readyNotice {
                        // IMP-10: «Revisar ›» opens the upload flow on the waiting preview.
                        Aviso(message: readyNotice, action: "Revisar ›", bordered: true, perform: onUploadStatement)
                            .accessibilityIdentifier("resumen.avisoCartolaLista")
                    }
                    if let aviso = viewModel.avisoFinDePrueba {
                        // PLA-09: the notice links to the plans when this build can sell.
                        Group {
                            if planes != nil {
                                Aviso(message: aviso, action: PlanesAccess.linkTitle) { showingPlanes = true }
                            } else {
                                Nota {
                                    Text(aviso)
                                        .mirachText(.etiqueta)
                                        .foregroundStyle(Color.Mirach.Base.foreground)
                                }
                            }
                        }
                        .accessibilityIdentifier("resumen.avisoPrueba")
                    }
                    content
                    ApiVersionFootnote(viewModel: versionViewModel)
                        .frame(maxWidth: .infinity)
                }
                .padding(16)
            }
            // Pull to refresh repeats the query for the month on screen.
            .refreshable { await viewModel.refresh() }
            .background(Color.Mirach.Base.background)
            .navigationTitle("Resumen")
            .navigationBarTitleDisplayMode(.inline)
            .navigationDestination(isPresented: $showingPlanes) {
                if let planes {
                    PlanesView(
                        api: api, purchases: planes.purchases, userId: planes.userId,
                        onPlanChanged: planes.onPlanChanged
                    )
                }
            }
            // Runs when the screen appears (and again when `reloadToken` changes) and is
            // cancelled when it goes away.
            .task(id: reloadToken) {
                // Coming back from a bucket's detail restarts this task: the month the person
                // chose must survive that, so only a new token (or the first time) reloads.
                guard loadedToken != reloadToken else { return }
                await viewModel.load()
                if !Task.isCancelled { loadedToken = reloadToken }
            }
            .onChange(of: catalogRevision) { Task { await viewModel.refresh() } }
            .onChange(of: confirmedIngestaId, initial: true) { viewModel.importConfirmed(ingestaId: confirmedIngestaId) }
            .navigationDestination(for: BucketRoute.self) { route in
                DetalleBucketView(
                    api: api, bucket: route.bucket, periodo: route.periodo, catalogRevision: catalogRevision,
                    // A move changes this month's figures too: repeat the query for the month on screen.
                    onReclassified: { Task { await viewModel.refresh() } },
                    onCatalogChange: onCatalogChange
                )
            }
            .navigationDestination(for: IngresosRoute.self) { route in
                IngresosView(
                    api: api, periodo: route.periodo,
                    // Ignoring an income changes this month's figures too: repeat the query.
                    onChanged: { Task { await viewModel.refresh() } }
                )
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        switch viewModel.state {
        case .loading:
            VStack(spacing: 12) {
                ProgressView()
                Text("Cargando tu resumen…")
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 48)
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("resumen.loading")
        case .failed(.plusRequired):
            // The month is Plus: the sheet of the plans is the one the notice and Perfil already use.
            PlusRequiredNote()
        case .failed(let failure):
            ErrorBlock(failure: failure) { Task { await viewModel.retry() } }
        case .loaded(let mes):
            MonthSelector(
                periodo: mes.periodo,
                anterior: viewModel.anterior,
                siguiente: viewModel.siguiente,
                select: { periodo in Task { await viewModel.select(periodo) } },
                titleFont: .mirach(.cuerpoDestacado)
            )
            let reading = ResumenPresentation.reading(for: mes, lectura: viewModel.lectura)
            if let datosHasta = reading.datosHasta {
                Text(datosHasta)
                    .mirachText(.etiqueta)
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .accessibilityElement(children: .combine)
                    .accessibilityIdentifier("resumen.datosHasta")
            }
            if mes.sinIngreso {
                EmptyMonth(onUpload: onUploadStatement)
            } else {
                ResumenContent(mes: mes, reading: reading)
                if viewModel.teSirvioIngestaId != nil {
                    TeSirvioCard(
                        onAnswer: { respuesta in Task { await viewModel.answerTeSirvio(respuesta) } },
                        onDismiss: viewModel.dismissTeSirvio
                    )
                }
            }
        }
    }
}

private struct EmptyMonth: View {
    let onUpload: () -> Void

    var body: some View {
        VStack(spacing: 8) {
            // The two texts read as one element for VoiceOver; the button stays its own
            // element so it remains reachable.
            VStack(spacing: 8) {
                Text("Todavía no hay datos este mes")
                    .font(.mirach(.headline))
                    .foregroundStyle(Color.Mirach.Base.foreground)
                Text("Cuando subas una cartola, aquí verás cómo se repartió tu mes.")
                    .multilineTextAlignment(.center)
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
            }
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("resumen.empty")
            Button("Subir cartola", action: onUpload)
                .prominentButton()
                .controlSize(.large)
                .padding(.top, 8)
                .accessibilityIdentifier("resumen.upload")
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 32)
    }
}

private struct ErrorBlock: View {
    let failure: ResumenViewModel.Failure
    let retry: () -> Void

    var body: some View {
        VStack(spacing: 12) {
            Text(message)
                .multilineTextAlignment(.center)
                .foregroundStyle(Color.Mirach.Feedback.errorText)
            Button("Reintentar", action: retry)
                .prominentButton()
                .accessibilityIdentifier("resumen.retry")
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 48)
        .accessibilityIdentifier("resumen.error")
    }

    private var message: String {
        switch failure {
        case .connection: "Problema de conexión. Revisa tu conexión e inténtalo de nuevo."
        case .server, .plusRequired: "No pudimos cargar el resumen. Inténtalo de nuevo en unos segundos."
        }
    }
}
