import Foundation
@testable import Mirach

/// A store that answers what the test tells it and records what it was asked.
@MainActor
final class FakePlusPurchases: PlusPurchases {
    enum Call: Equatable {
        case ofertas(userId: String)
        case comprar(ProductoPlus, userId: String)
        case restaurar(userId: String)
        case sessionEnded
    }

    nonisolated static let precios: [OfertaPlus] = [
        OfertaPlus(producto: .mensual, precio: "$1.990"),
        OfertaPlus(producto: .anual, precio: "$14.990"),
        OfertaPlus(producto: .fundador, precio: "$39.990"),
    ]

    var ofertasResult: Result<[OfertaPlus], any Error> = .success(FakePlusPurchases.precios)
    var compraResult: ResultadoCompra = .comprada
    var restauracionResult: ResultadoRestauracion = .restaurada
    /// Runs while a purchase is out, so a test can look at the state in between.
    var duringCompra: @MainActor () async -> Void = {}
    private(set) var calls: [Call] = []

    func ofertas(userId: String) async throws -> [OfertaPlus] {
        calls.append(.ofertas(userId: userId))
        return try ofertasResult.get()
    }

    func comprar(_ producto: ProductoPlus, userId: String) async -> ResultadoCompra {
        calls.append(.comprar(producto, userId: userId))
        await duringCompra()
        return compraResult
    }

    func restaurar(userId: String) async -> ResultadoRestauracion {
        calls.append(.restaurar(userId: userId))
        return restauracionResult
    }

    func sessionEnded() async {
        calls.append(.sessionEnded)
    }
}
