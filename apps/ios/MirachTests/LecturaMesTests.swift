import Foundation
import Testing
@testable import Mirach

/// The month reading of the Inicio (`GET /api/resumen/lectura`): wire mapping, date format and
/// what each item shows.
struct LecturaMesTests {
    private let serverURL = URL(string: "https://example.test")!

    private func api(_ transport: FakeTransport) -> OpenAPIMirachAPI {
        OpenAPIMirachAPI(serverURL: serverURL, transport: transport)
    }

    /// A `GET /api/resumen/lectura` body. Each field after `periodo` is already JSON text.
    private func body(
        periodo: String = "2026-09",
        datosHasta: String = #""2026-10-18""#,
        sinGastar: String = #""120000""#,
        frase: String = #"{"texto":"Vas dentro de lo que te propusiste en todo.","bloque":null,"monto":null,"montoDesconocido":null,"desvioBp":null,"desvioDesconocidoBp":null}"#
    ) -> String {
        #"{"periodo":"\#(periodo)","fechaInicio":"2026-09-01","fechaFin":"2026-09-30","datosHasta":\#(datosHasta),"sinGastar":\#(sinGastar),"cantidadDesconocido":0,"frase":\#(frase)}"#
    }

    // MARK: wire

    @Test func readsTheReadingOfTheMonthAskedFor() async throws {
        let transport = FakeTransport.json(body())

        let lectura = try await api(transport).lectura(periodo: Periodo("2026-09"))

        #expect(lectura.periodo == Periodo("2026-09"))
        #expect(lectura.datosHasta == DiaCalendario("2026-10-18"))
        #expect(lectura.sinGastar == 120_000)
        #expect(lectura.frase == "Vas dentro de lo que te propusiste en todo.")
        #expect(transport.requests.first?.path == "/api/resumen/lectura?periodo=2026-09")
    }

    @Test func withoutAPeriodTheAPIPicksTheLatestMonth() async throws {
        let transport = FakeTransport.json(body())

        _ = try await api(transport).lectura(periodo: nil)

        #expect(transport.requests.first?.path == "/api/resumen/lectura")
    }

    @Test func everyNullableFieldMapsToNil() async throws {
        let lectura = try await api(.json(body(datosHasta: "null", sinGastar: "null", frase: "null")))
            .lectura(periodo: nil)

        #expect(lectura.datosHasta == nil)
        #expect(lectura.sinGastar == nil)
        #expect(lectura.frase == nil)
    }

    @Test func zeroPesosIsAValueNotAMissingOne() async throws {
        let lectura = try await api(.json(body(sinGastar: #""0""#))).lectura(periodo: nil)

        #expect(lectura.sinGastar == 0)
    }

    @Test func rejectsBodiesTheAppCannotTrust() async {
        let broken = [
            body(periodo: "2026-13"),
            body(sinGastar: #""12,5""#),
            body(datosHasta: #""18/10/2026""#),
            body(datosHasta: #""2026-13-01""#),
        ]
        for text in broken {
            await #expect(throws: DecodingError.self) {
                _ = try await api(.json(text)).lectura(periodo: nil)
            }
        }
    }

    @Test func aForbiddenAnswerIsAFailureTheScreenCanIgnore() async {
        let transport = FakeTransport.json(#"{"message":"Plus","code":"PLAN_PLUS_REQUERIDO"}"#, status: .forbidden)

        await #expect(throws: (any Error).self) {
            _ = try await api(transport).lectura(periodo: nil)
        }
    }

    // MARK: date

    @Test func theDayHasNoLeadingZeroTheMonthIsFullAndLowercaseAndThereIsNoYear() {
        #expect(Format.dayMonth(DiaCalendario("2026-10-18")!) == "18 de octubre")
        #expect(Format.dayMonth(DiaCalendario("2026-03-05")!) == "5 de marzo")
        #expect(Format.dayMonth(DiaCalendario("2027-01-31")!) == "31 de enero")
        #expect(Format.dayMonth(DiaCalendario("2026-12-01")!) == "1 de diciembre")
    }

    @Test func aDayThatIsNotADateIsRefused() {
        #expect(DiaCalendario("2026-10") == nil)
        #expect(DiaCalendario("2026-10-00") == nil)
        #expect(DiaCalendario("2026-10-32") == nil)
        #expect(DiaCalendario("2026-00-10") == nil)
        #expect(DiaCalendario("hola") == nil)
    }

    // MARK: presentation

    private func lectura(
        datosHasta: String? = "2026-10-18", sinGastar: Int? = 120_000, frase: String? = "Todo en orden."
    ) -> LecturaMes {
        LecturaMes(
            periodo: Periodo("2026-09")!, datosHasta: datosHasta.flatMap(DiaCalendario.init),
            sinGastar: sinGastar, frase: frase
        )
    }

    @Test func showsTheThreeItemsWithTheWordsOfTheSpec() {
        let items = ResumenPresentation.reading(for: SampleData.septiembre, lectura: lectura())

        #expect(items.datosHasta == "Datos hasta el 18 de octubre")
        #expect(items.frase == "Todo en orden.")
        #expect(items.sinGastar?.label == "Sin gastar")
        #expect(items.sinGastar?.value == "$120.000")
        // One element for VoiceOver, with the words that are shown.
        #expect(items.sinGastar?.spoken == "Sin gastar $120.000")
    }

    @Test func eachItemHidesWhenItsFieldIsNull() {
        let items = ResumenPresentation.reading(
            for: SampleData.septiembre, lectura: lectura(datosHasta: nil, sinGastar: nil, frase: nil)
        )

        #expect(items == ResumenPresentation.Reading(datosHasta: nil, frase: nil, sinGastar: nil))
        #expect(!items.isVisible)
    }

    @Test func zeroPesosShowsAsAZeroRow() {
        let items = ResumenPresentation.reading(for: SampleData.septiembre, lectura: lectura(sinGastar: 0))

        #expect(items.sinGastar?.value == "$0")
        #expect(items.sinGastar?.spoken == "Sin gastar $0")
    }

    @Test func anEmptyMonthShowsNoneOfTheItems() {
        let empty = SampleData.mes("2026-09", ingreso: 0, sinIngreso: true)

        let items = ResumenPresentation.reading(for: empty, lectura: lectura())

        #expect(!items.isVisible)
    }

    @Test func noReadingShowsNothing() {
        #expect(!ResumenPresentation.reading(for: SampleData.septiembre, lectura: nil).isVisible)
    }
}
