import Foundation

/// Which accounts already went through the first-use onboarding on this device. Kept per device
/// on purpose: the server does not store it yet (issue #133), so a new phone asks again.
protocol OnboardingSeenStore: Sendable {
    func isSeen(userId: String) -> Bool
    func markSeen(userId: String)
}

/// A small JSON file with the user ids, nothing secret. A file and not `UserDefaults` on purpose:
/// user defaults are a required-reason API and the privacy manifest declares none
/// (`PrivacyManifestTests`).
final class FileOnboardingSeenStore: OnboardingSeenStore, @unchecked Sendable {
    private let lock = NSLock()
    private let file: URL

    /// `directory` is Application Support in the app; tests pass a scratch directory.
    init(directory: URL = URL.applicationSupportDirectory) {
        file = directory.appending(path: "onboarding-seen.json")
    }

    func isSeen(userId: String) -> Bool {
        lock.withLock { read().contains(userId) }
    }

    /// A failed write is not reported: the worst case is being asked again while the account
    /// is still empty.
    func markSeen(userId: String) {
        lock.withLock {
            let seen = read()
            guard !seen.contains(userId), let data = try? JSONEncoder().encode(seen + [userId]) else { return }
            try? FileManager.default.createDirectory(
                at: file.deletingLastPathComponent(), withIntermediateDirectories: true
            )
            try? data.write(to: file, options: .atomic)
        }
    }

    /// A missing or unreadable file means nothing was seen.
    private func read() -> [String] {
        guard let data = try? Data(contentsOf: file) else { return [] }
        return (try? JSONDecoder().decode([String].self, from: data)) ?? []
    }
}

/// For the UI-test stub and unit tests: forgets everything with the process.
final class InMemoryOnboardingSeenStore: OnboardingSeenStore, @unchecked Sendable {
    private let lock = NSLock()
    private var seen: Set<String>

    init(seen: Set<String> = []) {
        self.seen = seen
    }

    func isSeen(userId: String) -> Bool { lock.withLock { seen.contains(userId) } }
    func markSeen(userId: String) { lock.withLock { _ = seen.insert(userId) } }
}
