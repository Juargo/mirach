import SwiftUI

/// The signed-in area: the first-use onboarding for an account that needs it, then the tab bar of
/// the catalog (Resumen, Movimientos, Agregar, Categorías, Perfil).
struct SignedInView: View {
    enum Tab: Hashable { case resumen, movimientos, agregar, categorias, perfil }

    let environment: AppEnvironment.Dependencies
    /// The signed-in account: the store sells in its name.
    let userId: String
    @State private var selection = Tab.resumen
    /// Where the «Agregar» tab is: its root, the upload flow or the form of a manual movement.
    @State private var agregarPath: [AgregarRoute] = []
    @State private var versionViewModel: ApiVersionViewModel
    /// Bumped after each import so the Resumen reloads the new data.
    @State private var resumenReload = 0
    /// Bumped with `resumenReload` for everything that changes the month's movements from outside
    /// the Movimientos tab (its own moves reload the Resumen but not itself).
    @State private var movimientosReload = 0
    /// Bumped after each write to the catalog, wherever it happened: every screen that shows
    /// categories (Resumen, a bucket detail, Categorías, the review of a statement) reads again.
    @State private var catalogRevision = 0

    init(environment: AppEnvironment.Dependencies, userId: String) {
        self.environment = environment
        self.userId = userId
        _versionViewModel = State(initialValue: ApiVersionViewModel(api: environment.api))
    }

    var body: some View {
        Group {
            switch environment.onboarding.phase(for: userId) {
            case .checking:
                ProgressView()
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Color.Mirach.Base.background.ignoresSafeArea(.all))
                    .accessibilityIdentifier("signedin.checking")
            case .needed:
                OnboardingView(api: environment.api) { exit in
                    if exit == .uploadStatement { openUpload() }
                    environment.onboarding.finish(userId: userId)
                }
            case .notNeeded:
                tabs
            }
        }
        .task { await environment.onboarding.evaluate(userId: userId) }
    }

    private var tabs: some View {
        TabView(selection: $selection) {
            ResumenView(
                api: environment.api,
                versionViewModel: versionViewModel,
                reloadToken: resumenReload,
                catalogRevision: catalogRevision,
                onCatalogChange: catalogChanged,
                readyNotice: environment.subir.readyNotice,
                onUploadStatement: openUpload,
                planes: planes,
                confirmedIngestaId: environment.subir.lastImportedIngestaId,
                handledStore: environment.teSirvioStore
            )
            .tabItem { Label("Resumen", systemImage: "chart.pie") }
            .tag(Tab.resumen)

            MovimientosView(
                api: environment.api,
                reloadToken: movimientosReload,
                catalogRevision: catalogRevision,
                onChanged: { resumenReload += 1 }
            )
            .tabItem { Label("Movimientos", systemImage: "list.bullet") }
            .tag(Tab.movimientos)

            AgregarView(
                path: $agregarPath,
                subir: environment.subir,
                api: environment.api,
                onCartolaDeleted: statementsChanged,
                onShowSummary: { selection = .resumen },
                onManualSaved: manualSaved,
                testFixtureURL: AppEnvironment.uiTestFixtureURL()
            )
            .tabItem { Label("Agregar", systemImage: "plus.circle") }
            .tag(Tab.agregar)

            CategoriasView(api: environment.api, catalogRevision: catalogRevision, onChange: catalogChanged)
                .tabItem { Label("Categorías", systemImage: "tag") }
                .tag(Tab.categorias)

            PerfilView(
                viewModel: PerfilViewModel(
                    api: environment.api, session: environment.session, googleSignIn: environment.googleSignIn
                ),
                api: environment.api,
                // A new profile changes every month's targets: the Resumen reads again.
                onBudgetProfileSaved: statementsChanged,
                planes: planes
            )
                .tabItem { Label("Perfil", systemImage: "person.crop.circle") }
                .tag(Tab.perfil)
        }
        // Every screen that can get "Esta función es parte de Mirach Plus." reads the way to the plans here.
        .environment(\.planesAccess, planes)
        // Opening the upload flow, any way, settles the «cartola lista» notice.
        .onChange(of: isUploadVisible, initial: true) { environment.subir.uploadTabVisibilityChanged(isUploadVisible) }
        .onChange(of: environment.subir.importsCompleted) { statementsChanged() }
        // After a merge the account has new statements, movements and categories: everything reads again.
        .onChange(of: environment.session.mergeRevision) {
            statementsChanged()
            catalogChanged()
        }
        // The whole area leaves the screen on sign-out (also after a 401): drop the file copy
        // and any password. Switching tabs does not trigger this.
        .onDisappear { environment.subir.discard() }
    }

    /// The upload flow is what the person is looking at: the «Agregar» tab with that screen pushed.
    private var isUploadVisible: Bool {
        selection == .agregar && agregarPath.contains(.subirCartola)
    }

    /// Straight to the upload flow, skipping the choice (the Resumen's button, the notice, the onboarding).
    private func openUpload() {
        agregarPath = [.subirCartola]
        selection = .agregar
    }

    /// The server saved a movement typed by hand (MOV-02): back to the Resumen, and the
    /// Movimientos read again, and VoiceOver hears it.
    private func manualSaved(_ announcement: String) {
        agregarPath = []
        selection = .resumen
        statementsChanged()
        AccessibilityNotification.Announcement(announcement).post()
    }

    /// An import, a deleted statement, a saved profile or a merge: the Resumen and the movements read again.
    private func statementsChanged() {
        resumenReload += 1
        movimientosReload += 1
    }

    /// `nil` when this build cannot sell: no screen links to the plans.
    private var planes: PlanesAccess? {
        environment.purchases.map { purchases in
            PlanesAccess(api: environment.api, purchases: purchases, userId: userId) {
                // Plus lifts the limits on months, banks, categories and profiles.
                statementsChanged()
                catalogChanged()
                // Plus has no bank limit: the Subir screen reads the plan again.
                Task { await environment.subir.refreshPlan() }
            }
        }
    }

    private func catalogChanged() {
        catalogRevision += 1
        Task { await environment.subir.catalogDidChange() }
    }
}
