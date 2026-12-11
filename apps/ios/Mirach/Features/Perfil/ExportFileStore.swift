import Foundation

/// Where an export lives while the share sheet is open: a dedicated temporary folder, so leftovers
/// are easy to find and remove (PRI-04).
struct ExportFileStore: Sendable {
    let directory: URL

    init(directory: URL = FileManager.default.temporaryDirectory.appendingPathComponent("exports", isDirectory: true)) {
        self.directory = directory
    }

    /// `mirach-movimientos-YYYY-MM-DD.csv` with the UTC date of `date`.
    static func fileName(for date: Date) -> String {
        let day = date.formatted(
            Date.ISO8601FormatStyle(timeZone: TimeZone(identifier: "UTC")!).year().month().day()
        )
        return "mirach-movimientos-\(day).csv"
    }

    /// Removes whatever an earlier export left behind.
    func clear() {
        try? FileManager.default.removeItem(at: directory)
    }

    /// Clears the folder, then writes `data` byte for byte under the dated name.
    func write(_ data: Data, on date: Date) throws -> URL {
        clear()
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let url = directory.appendingPathComponent(Self.fileName(for: date))
        try data.write(to: url, options: .atomic)
        return url
    }

    func remove(_ url: URL) {
        try? FileManager.default.removeItem(at: url)
    }
}
