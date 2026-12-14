import Foundation
import Observation

/// State of "Detalle de la cartola": one import with its summary and movements, and deleting it
/// through the list's own path so the list and the other screens refresh as they already do.
@MainActor
@Observable
final class CartolaDetalleViewModel {
    typealias Failure = CartolasSubidasViewModel.Failure

    enum State: Equatable {
        case loading
        case loaded(CartolaDetalle)
        case failed(Failure)
    }

    private(set) var state: State = .loading
    /// A line to announce: the import is gone, or deleting it failed.
    private(set) var notice: String?
    private(set) var isConfirming = false
    private(set) var isDeleting = false
    /// The screen should go back to the list.
    private(set) var isClosed = false

    /// What the list already knows: the header shows while the detail loads.
    let cartola: CartolaSubida
    private let api: any MirachAPI
    /// The list's `confirmDeletion`: the same API call, list refresh and change notification.
    private let delete: @MainActor (CartolaSubida) async -> CartolasSubidasViewModel.Message?
    /// The list's `refresh`, for an import found missing on load.
    private let refreshList: @MainActor () async -> Void
    private var generation = 0
    private var needsLoad = true

    init(
        cartola: CartolaSubida, api: any MirachAPI,
        delete: @escaping @MainActor (CartolaSubida) async -> CartolasSubidasViewModel.Message?,
        refreshList: @escaping @MainActor () async -> Void
    ) {
        self.cartola = cartola
        self.api = api
        self.delete = delete
        self.refreshList = refreshList
    }

    /// Runs `load()` unless one already finished: the view's task restarts on every appearance.
    func loadIfNeeded() async {
        guard needsLoad else { return }
        await load()
    }

    func load() async {
        state = .loading
        generation += 1
        let mine = generation
        do {
            let detalle = try await api.cartolaDetalle(id: cartola.id)
            guard mine == generation else { return }
            needsLoad = false
            state = .loaded(detalle)
        } catch CartolaDetalleError.notFound {
            guard mine == generation else { return }
            needsLoad = false
            await gone()
        } catch {
            guard mine == generation, let failure = CartolasSubidasViewModel.failure(for: error) else { return }
            needsLoad = false
            state = .failed(failure)
        }
    }

    func retry() async { await load() }

    // MARK: deleting

    func requestDeletion() { if !isDeleting { isConfirming = true } }

    func cancelDeletion() { isConfirming = false }

    func confirmDeletion() async {
        isConfirming = false
        guard !isDeleting else { return }
        isDeleting = true
        notice = nil
        defer { isDeleting = false }
        switch await delete(cartola) {
        case .deleted?: isClosed = true
        case .alreadyGone?:
            notice = CartolasPresentation.gone
            isClosed = true
        case .failed?: notice = CartolasSubidasViewModel.Message.failed.text
        case nil: break
        }
    }

    /// Missing on load: say so, go back, and have the list read itself again.
    private func gone() async {
        notice = CartolasPresentation.gone
        isClosed = true
        await refreshList()
    }
}
