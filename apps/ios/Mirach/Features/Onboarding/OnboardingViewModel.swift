import Foundation
import Observation

/// The first-use onboarding (PER-01): monthly income, budget profile, first statement.
/// The income is optional and is saved together with the profile, in one request: the API
/// requires `perfil` on every save.
@MainActor
@Observable
final class OnboardingViewModel {
    enum Step: Int, CaseIterable {
        case ingreso = 1, perfil, cartola
    }

    enum Failure: Equatable {
        case connection
        case server
    }

    enum SaveState: Equatable {
        case idle
        case saving
        case failed(Failure)
    }

    enum Copy {
        static let incomeTitle = "¿Cuánto ganas al mes?"
        static let incomeText =
            "Tu ingreso líquido mensual, en pesos. Lo usamos para calcular cuánto de tu plata va a cada bloque."
        static let incomeLabel = "Ingreso mensual"
        static let incomeSkip = "Prefiero que lo calcule la app"
        static let profileTitle = "Elige tu perfil"
        static let profileText =
            "Define cuánto de tu ingreso va a Necesidades, Gustos y Ahorro. Puedes cambiarlo cuando quieras en Perfil."
        static let statementTitle = "Sube tu primera cartola"
        static let statementText = "Con una cartola de tu banco verás cómo se repartió tu mes."
        static let statementUpload = "Subir cartola"
        static let statementLater = "Ahora no"
        static let next = "Continuar"
        static let back = "Atrás"
        static let saveConnection = "Problema de conexión. Revisa tu conexión e inténtalo de nuevo."
        static let saveServer = "No pudimos guardar tus datos. Inténtalo de nuevo."

        static func progress(_ step: Step) -> String { "Paso \(step.rawValue) de \(Step.allCases.count)" }
    }

    private(set) var step: Step = .ingreso
    /// The field as shown: digits with the thousands separator.
    private(set) var incomeText = ""
    /// The card picked; the recommended profile until the stored one is known.
    private(set) var selection: PerfilPredefinido? = .p50_30_20
    private(set) var saveState: SaveState = .idle

    /// What the server has, once read; `nil` while unknown (then the selection is always sent).
    private var stored: PerfilPresupuesto?
    /// The income the person confirmed with "Continuar"; `nil` after skipping.
    private var declaredIncome: Int?
    private let api: any MirachAPI

    init(api: any MirachAPI) {
        self.api = api
    }

    private var begun = false

    /// The screen appeared: the first step is shown (once, however often the view reappears).
    func begin() {
        guard !begun else { return }
        begun = true
        announceStep()
    }

    /// S3: every step shown is reported, fire and forget; a lost event never changes the step.
    private func announceStep() {
        let api = api, step = step
        Task { await api.registrar(.onboardingPaso(step)) }
    }

    private func show(_ next: Step) {
        step = next
        announceStep()
    }

    // MARK: income

    var income: Int? { PesoInput.amount(from: incomeText) }
    var canContinueWithIncome: Bool { (income ?? 0) > 0 }

    func setIncomeText(_ text: String) {
        incomeText = PesoInput.display(text)
    }

    func continueWithIncome() {
        guard step == .ingreso, canContinueWithIncome else { return }
        declaredIncome = income
        show(.perfil)
    }

    /// «Prefiero que lo calcule la app»: nothing is declared, whatever was typed.
    func skipIncome() {
        guard step == .ingreso else { return }
        declaredIncome = nil
        incomeText = ""
        show(.perfil)
    }

    // MARK: profile

    var canContinueWithProfile: Bool { selection != nil && saveState != .saving }

    var saveFailureMessage: String? {
        guard case .failed(let failure) = saveState else { return nil }
        return failure == .connection ? Copy.saveConnection : Copy.saveServer
    }

    /// Preselects what the server has. A failed reading is not shown: the recommended profile
    /// stays selected and the save sends it.
    func loadProfile() async {
        guard stored == nil, let perfil = try? await api.perfilPresupuesto() else { return }
        stored = perfil
        if case .predefinido(let predefinido) = perfil { selection = predefinido } else { selection = nil }
    }

    func select(_ perfil: PerfilPredefinido) {
        guard saveState != .saving else { return }
        selection = perfil
        saveState = .idle
    }

    /// One request with the profile and, when declared, the income. Nothing to send when the
    /// person skipped the income and kept the profile the server already has.
    func saveAndContinue() async {
        guard step == .perfil, canContinueWithProfile, let selection else { return }
        guard declaredIncome != nil || stored != .predefinido(selection) else {
            show(.cartola)
            return
        }
        saveState = .saving
        do {
            if let declaredIncome {
                stored = try await api.guardarPerfilPresupuesto(selection, ingresoDeclarado: declaredIncome)
            } else {
                stored = try await api.guardarPerfilPresupuesto(selection)
            }
            saveState = .idle
            show(.cartola)
        } catch {
            switch error {
            // The root view is leaving for sign-in, or the screen went away: no message.
            case is CancellationError, APIError.sessionExpired: saveState = .idle
            case let error as URLError where error.code == .cancelled: saveState = .idle
            case is URLError: saveState = .failed(.connection)
            default: saveState = .failed(.server)
            }
        }
    }

    // MARK: navigation

    var canGoBack: Bool { step != .ingreso && saveState != .saving }

    func back() {
        guard canGoBack, let previous = Step(rawValue: step.rawValue - 1) else { return }
        saveState = .idle
        show(previous)
    }
}
