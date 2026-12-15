import Foundation

/// The answer to «¿Te sirvió este resumen?» (SOP-03). The raw values are the wire values.
enum RespuestaTeSirvio: String, Equatable, Sendable {
    case si
    case no
}
