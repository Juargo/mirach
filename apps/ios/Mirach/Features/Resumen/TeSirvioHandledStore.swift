import Foundation

/// Which imports already had their «¿Te sirvió este resumen?» card answered or dismissed on this
/// device: the card shows once per import.
protocol TeSirvioHandledStore: Sendable {
    func isHandled(ingestaId: String) -> Bool
    func markHandled(ingestaId: String)
}

/// A small JSON file with the import ids, nothing secret. A file and not `UserDefaults` on
/// purpose: user defaults are a required-reason API and the privacy manifest declares none
/// (`PrivacyManifestTests`).
final class FileTeSirvioHandledStore: TeSirvioHandledStore, @unchecked Sendable {
    private let lock = NSLock()
    private let file: URL

    /// `directory` is Application Support in the app; tests pass a scratch directory.
    init(directory: URL = URL.applicationSupportDirectory) {
        file = directory.appending(path: "te-sirvio-handled.json")
    }

    func isHandled(ingestaId: String) -> Bool {
        lock.withLock { read().contains(ingestaId) }
    }

    /// A failed write is not reported: the worst case is being asked once more.
    func markHandled(ingestaId: String) {
        lock.withLock {
            let handled = read()
            guard !handled.contains(ingestaId), let data = try? JSONEncoder().encode(handled + [ingestaId]) else { return }
            try? FileManager.default.createDirectory(
                at: file.deletingLastPathComponent(), withIntermediateDirectories: true
            )
            try? data.write(to: file, options: .atomic)
        }
    }

    /// A missing or unreadable file means nothing was handled.
    private func read() -> [String] {
        guard let data = try? Data(contentsOf: file) else { return [] }
        return (try? JSONDecoder().decode([String].self, from: data)) ?? []
    }
}

/// For the UI-test stub and unit tests: forgets everything with the process.
final class InMemoryTeSirvioHandledStore: TeSirvioHandledStore, @unchecked Sendable {
    private let lock = NSLock()
    private var handled: Set<String>

    init(handled: Set<String> = []) {
        self.handled = handled
    }

    func isHandled(ingestaId: String) -> Bool { lock.withLock { handled.contains(ingestaId) } }
    func markHandled(ingestaId: String) { lock.withLock { _ = handled.insert(ingestaId) } }
}
