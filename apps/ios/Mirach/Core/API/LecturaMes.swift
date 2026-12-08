import Foundation

/// What the Inicio says about a month beyond its 50/30/20 figures (`GET /api/resumen/lectura`).
/// The API words and computes everything; the app only shows it (ADR-001).
struct LecturaMes: Equatable, Sendable {
    let periodo: Periodo
    /// Day of the last movement of the month; `nil` when the month has none.
    let datosHasta: DiaCalendario?
    /// Whole pesos of the income not yet assigned to a block; `nil` when the month has no income.
    let sinGastar: Int?
    /// The phrase of the month, as the API worded it; `nil` when the month has no income.
    let frase: String?
}

/// A calendar day, `AAAA-MM-DD` on the wire.
struct DiaCalendario: Equatable, Sendable {
    let year: Int
    let month: Int
    let day: Int

    init?(_ text: String) {
        let parts = text.split(separator: "-", omittingEmptySubsequences: false)
        guard parts.count == 3, parts[0].count == 4, parts[1].count == 2, parts[2].count == 2,
              let year = Int(parts[0]), let month = Int(parts[1]), let day = Int(parts[2]),
              (1...12).contains(month), (1...31).contains(day)
        else { return nil }
        self.year = year
        self.month = month
        self.day = day
    }
}

/// Wire shape of `GET /api/resumen/lectura` to `LecturaMes`; a body the app cannot trust throws
/// `DecodingError` like the summary's mapper.
enum LecturaMesMapper {
    typealias Wire = Components.Schemas.LecturaMesResponse

    static func map(_ wire: Wire) throws -> LecturaMes {
        guard let periodo = Periodo(wire.periodo) else { throw ResumenMapper.malformed("periodo \(wire.periodo)") }
        let datosHasta = try wire.datosHasta.map { text in
            guard let day = DiaCalendario(text) else { throw ResumenMapper.malformed("datosHasta \(text)") }
            return day
        }
        let sinGastar = try wire.sinGastar.map { text in
            do { return try Money.pesos(text) } catch { throw ResumenMapper.malformed("amount \(text)") }
        }
        return LecturaMes(
            periodo: periodo, datosHasta: datosHasta, sinGastar: sinGastar, frase: wire.frase?.value1.texto
        )
    }
}
