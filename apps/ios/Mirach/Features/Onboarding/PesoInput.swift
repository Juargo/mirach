import Foundation

/// What the person types in a peso field: digits only, shown with the thousands separator.
/// Whole pesos, exact integers; never floating point.
enum PesoInput {
    /// Far above any monthly income and far below what an `Int` holds.
    static let maxDigits = 12

    /// Keeps the ASCII digits of `text` (pasted text may carry `$`, dots or spaces), drops leading
    /// zeros and anything past `maxDigits`.
    static func digits(from text: String) -> String {
        let digits = text.filter { $0 >= "0" && $0 <= "9" }.drop { $0 == "0" }
        return String(digits.prefix(maxDigits))
    }

    /// `nil` for an empty field.
    static func amount(from text: String) -> Int? {
        Int(digits(from: text))
    }

    /// `1.200.000`; empty stays empty.
    static func display(_ text: String) -> String {
        amount(from: text).map { Format.grouped(UInt($0)) } ?? ""
    }
}
