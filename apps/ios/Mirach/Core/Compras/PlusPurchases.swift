import Foundation

/// What the stores sell (S10). The raw values are the product ids of App Store Connect.
enum ProductoPlus: String, CaseIterable, Sendable {
    case mensual = "plus_mensual"
    case anual = "plus_anual"
    /// One-time purchase that gives Plus for life (PLA-10).
    case fundador = "plus_fundador"
}

/// A product the store can sell right now, with the price the store shows for this person.
struct OfertaPlus: Equatable, Sendable {
    var producto: ProductoPlus
    /// Already formatted by the store, in the currency of the person's storefront.
    var precio: String
}

enum ResultadoCompra: Equatable, Sendable {
    case comprada
    /// The person closed the store sheet.
    case cancelada
    /// The store accepted the request but has not charged yet (for example "Ask to Buy").
    case pendiente
    case fallida
}

enum ResultadoRestauracion: Equatable, Sendable {
    case restaurada
    /// The store account has no purchase of Mirach.
    case sinCompras
    case fallida
}

/// The store, as the app needs it (PLA-05). It only sells: whether the account has Plus is
/// always asked to the API (`GET /api/plan`), never read from here.
///
/// Every call names the Mirach account. The implementation must make the store know that
/// account before it sells or restores anything, so no purchase is ever made without an owner.
@MainActor
protocol PlusPurchases {
    /// The products on sale, in no particular order. Throws when the store cannot be reached.
    func ofertas(userId: String) async throws -> [OfertaPlus]
    func comprar(_ producto: ProductoPlus, userId: String) async -> ResultadoCompra
    /// PLA-05: brings the purchases of the store account to this Mirach account.
    func restaurar(userId: String) async -> ResultadoRestauracion
    /// The session ended (sign-out, expiry, deletion): forget whose purchases these were.
    func sessionEnded() async
}
