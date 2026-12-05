import Foundation

/// Single place for build-independent configuration. Views never hardcode URLs.
enum AppConfiguration {
    /// Production API (Render free tier: ~50 s cold start after idle).
    static let productionAPIBaseURL = URL(string: "https://mirach-api.onrender.com")!

    /// Injected at build time from `MIRACH_API_BASE_URL` (Config/*.xcconfig → Info.plist):
    /// production in Release, the API on this machine in Debug. Falls back to production.
    static let apiBaseURL: URL = {
        let configured = Bundle.main.object(forInfoDictionaryKey: "MIRACH_API_BASE_URL") as? String
        return configured.flatMap(URL.init(string:)) ?? productionAPIBaseURL
    }()

    /// Generous on purpose: a cold start of the free tier can take about a minute.
    static let requestTimeout: TimeInterval = 90

    /// Public client key (ADR-047), injected at build time from `MIRACH_API_KEY`
    /// (Config/Secrets.xcconfig → Info.plist). Empty when not configured.
    static var apiKey: String {
        Bundle.main.object(forInfoDictionaryKey: "MIRACH_API_KEY") as? String ?? ""
    }
}
