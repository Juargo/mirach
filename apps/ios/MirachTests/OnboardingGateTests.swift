import Foundation
import Testing
@testable import Mirach

@MainActor
struct OnboardingGateTests {
    private struct Rig {
        let gate: OnboardingGate
        let api: FakeMirachAPI
        let store: InMemoryOnboardingSeenStore
    }

    private func makeRig(seen: Set<String> = []) -> Rig {
        let api = FakeMirachAPI()
        let store = InMemoryOnboardingSeenStore(seen: seen)
        return Rig(gate: OnboardingGate(api: api, store: store), api: api, store: store)
    }

    private let september = Periodo("2026-09")!

    @Test func anAccountSeenOnThisDeviceNeedsNoReading() async {
        let rig = makeRig(seen: ["u-1"])

        #expect(rig.gate.phase(for: "u-1") == .notNeeded)
        await rig.gate.evaluate(userId: "u-1")

        #expect(rig.gate.phase(for: "u-1") == .notNeeded)
        #expect(rig.api.periodosCalls == 0)
        #expect(rig.api.ingresoDeclaradoCalls == 0)
    }

    @Test func anAccountCreatedHereAlwaysGetsItWithoutReading() async {
        let rig = makeRig()
        // Even if the server somehow answered data, the app knows the account is new.
        rig.api.setPeriodosResult(.success([september]))

        rig.gate.accountCreatedHere(userId: "anon-1")
        #expect(rig.gate.phase(for: "anon-1") == .needed)
        await rig.gate.evaluate(userId: "anon-1")

        #expect(rig.gate.phase(for: "anon-1") == .needed)
        #expect(rig.api.periodosCalls == 0)
        #expect(rig.store.isSeen(userId: "anon-1") == false)
    }

    @Test func anEmptyAccountNotSeenGetsIt() async {
        let rig = makeRig(seen: ["someone-else"])

        #expect(rig.gate.phase(for: "u-1") == .checking)
        await rig.gate.evaluate(userId: "u-1")

        #expect(rig.gate.phase(for: "u-1") == .needed)
        #expect(rig.store.isSeen(userId: "u-1") == false)
    }

    @Test func anAccountWithMovementsSkipsItAndIsMarkedAsSeen() async {
        let rig = makeRig()
        rig.api.setPeriodosResult(.success([september]))

        await rig.gate.evaluate(userId: "u-1")

        #expect(rig.gate.phase(for: "u-1") == .notNeeded)
        #expect(rig.store.isSeen(userId: "u-1"))
    }

    @Test func anAccountWithADeclaredIncomeSkipsItAndIsMarkedAsSeen() async {
        let rig = makeRig()
        rig.api.setIngresoDeclaradoResult(.success(1_200_000))

        await rig.gate.evaluate(userId: "u-1")

        #expect(rig.gate.phase(for: "u-1") == .notNeeded)
        #expect(rig.store.isSeen(userId: "u-1"))
    }

    @Test func aFailedReadingShowsTheAppAndMarksNothing() async {
        let rig = makeRig()
        rig.api.setPeriodosResult(.failure(URLError(.notConnectedToInternet)))

        await rig.gate.evaluate(userId: "u-1")

        #expect(rig.gate.phase(for: "u-1") == .notNeeded)
        #expect(rig.store.isSeen(userId: "u-1") == false)
    }

    @Test func finishingMarksTheAccountAsSeenAndClosesIt() async {
        let rig = makeRig()
        rig.gate.accountCreatedHere(userId: "anon-1")

        rig.gate.finish(userId: "anon-1")

        #expect(rig.gate.phase(for: "anon-1") == .notNeeded)
        #expect(rig.store.isSeen(userId: "anon-1"))
        // Another account on the same device is decided on its own.
        #expect(rig.gate.phase(for: "u-2") == .checking)
    }

    @Test func theSeenListSurvivesOnDiskPerUser() throws {
        let directory = FileManager.default.temporaryDirectory.appending(path: "onboarding-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: directory) }
        #expect(FileOnboardingSeenStore(directory: directory).isSeen(userId: "u-1") == false, "no file yet")

        FileOnboardingSeenStore(directory: directory).markSeen(userId: "u-1")
        FileOnboardingSeenStore(directory: directory).markSeen(userId: "u-1")
        let reopened = FileOnboardingSeenStore(directory: directory)

        #expect(reopened.isSeen(userId: "u-1"))
        #expect(reopened.isSeen(userId: "u-2") == false)
        let stored = try JSONDecoder().decode(
            [String].self, from: Data(contentsOf: directory.appending(path: "onboarding-seen.json"))
        )
        #expect(stored == ["u-1"])
    }
}
