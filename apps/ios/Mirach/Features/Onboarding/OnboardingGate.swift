import Foundation
import Observation

/// Decides whether the signed-in account starts with the first-use onboarding (PER-01).
///
/// An account the app just created without sign-in always gets it. Any other account gets it
/// when it is empty (no declared income and no month with movements) and it was not seen on
/// this device. The server stores no "onboarding done" yet, so this is deduced on the device.
@MainActor
@Observable
final class OnboardingGate {
    enum Phase: Equatable {
        /// Reading the account to decide: show neither the onboarding nor the tabs.
        case checking
        case needed
        case notNeeded
    }

    private var decided: [String: Phase] = [:]
    private var createdHere: Set<String> = []
    private let api: any MirachAPI
    private let store: any OnboardingSeenStore

    init(api: any MirachAPI, store: any OnboardingSeenStore) {
        self.api = api
        self.store = store
    }

    /// What to show for this account right now. An account already seen needs no reading.
    func phase(for userId: String) -> Phase {
        if let phase = decided[userId] { return phase }
        if store.isSeen(userId: userId) { return .notNeeded }
        return createdHere.contains(userId) ? .needed : .checking
    }

    /// "Continuar sin cuenta" just created this account: it is new, no reading needed.
    func accountCreatedHere(userId: String) {
        createdHere.insert(userId)
    }

    /// Resolves `.checking`. An account with data is marked as seen, so the next launches skip
    /// the reading. A failed reading shows the app without marking anything: it is asked again
    /// on the next launch.
    func evaluate(userId: String) async {
        guard phase(for: userId) == .checking else { return }
        do {
            async let ingreso = api.ingresoDeclarado()
            async let periodos = api.periodos()
            let (declared, months) = try await (ingreso, periodos)
            let isEmpty = declared == nil && months.isEmpty
            if !isEmpty { store.markSeen(userId: userId) }
            decided[userId] = isEmpty ? .needed : .notNeeded
        } catch {
            decided[userId] = .notNeeded
        }
    }

    /// The person left the last step, by either action.
    func finish(userId: String) {
        store.markSeen(userId: userId)
        createdHere.remove(userId)
        decided[userId] = .notNeeded
    }
}
