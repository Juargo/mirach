import Foundation
import os
@preconcurrency import RevenueCat

/// `PlusPurchases` backed by RevenueCat (ADR-012). The SDK reads the public iOS key from
/// `REVENUECAT_API_KEY` in Info.plist (project.yml).
///
/// The SDK is configured with the Mirach user id (`appUserID`), never anonymously: the API's
/// webhook finds the account by that id, so a purchase without it would have no owner.
@MainActor
final class RevenueCatPurchases: PlusPurchases {
    private static let logger = Logger(subsystem: "app.mirachbudget.ios", category: "purchases")

    private let apiKey: String
    /// The log out of the session that just ended, while it is still on its way.
    private var ending: Task<Void, Never>?

    init(apiKey: String) {
        self.apiKey = apiKey
    }

    /// `nil` when this build has no key: the app then hides every link to the plans.
    static func fromBundle(_ bundle: Bundle = .main) -> RevenueCatPurchases? {
        guard let key = bundle.object(forInfoDictionaryKey: "REVENUECAT_API_KEY") as? String,
              !key.isEmpty else { return nil }
        return RevenueCatPurchases(apiKey: key)
    }

    func ofertas(userId: String) async throws -> [OfertaPlus] {
        try await identify(userId)
        return try await packages().compactMap { package in
            ProductoPlus(rawValue: package.storeProduct.productIdentifier).map {
                OfertaPlus(producto: $0, precio: package.storeProduct.localizedPriceString)
            }
        }
    }

    func comprar(_ producto: ProductoPlus, userId: String) async -> ResultadoCompra {
        do {
            try await identify(userId)
            guard let package = try await packages().first(where: {
                $0.storeProduct.productIdentifier == producto.rawValue
            }) else {
                Self.logger.error("The current offering does not sell \(producto.rawValue, privacy: .public)")
                return .fallida
            }
            let result = try await Purchases.shared.purchase(package: package)
            return result.userCancelled ? .cancelada : .comprada
        } catch let error as ErrorCode where error == .purchaseCancelledError {
            return .cancelada
        } catch let error as ErrorCode where error == .paymentPendingError {
            return .pendiente
        } catch {
            Self.report("Purchase", error)
            return .fallida
        }
    }

    func restaurar(userId: String) async -> ResultadoRestauracion {
        do {
            try await identify(userId)
            let info = try await Purchases.shared.restorePurchases()
            // The three products give the same entitlement (ADR-015), whatever its name.
            return info.entitlements.active.isEmpty ? .sinCompras : .restaurada
        } catch {
            Self.report("Restore", error)
            return .fallida
        }
    }

    func sessionEnded() async {
        let previous = ending
        let task = Task {
            await previous?.value
            await self.logOut()
        }
        ending = task
        await task.value
    }

    private func logOut() async {
        guard Purchases.isConfigured, !Purchases.shared.isAnonymous else { return }
        do {
            _ = try await Purchases.shared.logOut()
        } catch {
            Self.report("Log out", error)
        }
    }

    /// Makes the SDK act for `userId`: configures it on first use, switches user afterwards.
    private func identify(_ userId: String) async throws {
        // A log out still on its way must land first: landing later, it would leave the SDK
        // without an account right before a purchase.
        await ending?.value
        guard Purchases.isConfigured else {
            Purchases.configure(with: Configuration.Builder(withAPIKey: apiKey).with(appUserID: userId).build())
            return
        }
        guard Purchases.shared.appUserID != userId else { return }
        _ = try await Purchases.shared.logIn(userId)
    }

    /// The packages of the offering marked as current in RevenueCat.
    private func packages() async throws -> [Package] {
        try await Purchases.shared.offerings().current?.availablePackages ?? []
    }

    /// Domain and code only: the description can carry account details.
    private static func report(_ what: String, _ error: any Error) {
        let nsError = error as NSError
        logger.error(
            "\(what, privacy: .public) failed: \(nsError.domain, privacy: .public) \(nsError.code, privacy: .public)"
        )
    }
}

/// The store of the UI tests (`-uiTestStubbedClient`): fixed prices, every purchase goes through.
@MainActor
final class StubPlusPurchases: PlusPurchases {
    func ofertas(userId: String) async throws -> [OfertaPlus] {
        [
            OfertaPlus(producto: .mensual, precio: "$1.990"),
            OfertaPlus(producto: .anual, precio: "$14.990"),
            OfertaPlus(producto: .fundador, precio: "$39.990"),
        ]
    }

    func comprar(_ producto: ProductoPlus, userId: String) async -> ResultadoCompra { .comprada }
    func restaurar(userId: String) async -> ResultadoRestauracion { .sinCompras }
    func sessionEnded() async {}
}
