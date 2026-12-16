import Foundation

/// The answer to «¿Te sirvió este resumen?» (SOP-03). The raw values are the wire values.
enum RespuestaTeSirvio: String, Equatable, Sendable {
    case si
    case no
}

/// Where a bank guide was opened from (`guia_banco_abierta`). The raw values are the wire values.
enum OrigenGuiaBanco: String, Equatable, Sendable {
    case ayuda
    case subirCartola = "subir_cartola"
}

/// A product event of ADR-011 §2. Never carries amounts, descriptions or free text.
enum EventoProducto: Equatable, Sendable {
    case respuestaTeSirvio(RespuestaTeSirvio)
    /// A month of the summary was loaded and shown; `conDatos` is `!sinIngreso`.
    case resumenVisto(conDatos: Bool)
    case onboardingPaso(OnboardingViewModel.Step)
    /// `banco` is a `GuiaBanco.bank` name.
    case guiaBancoAbierta(banco: String, origen: OrigenGuiaBanco)
}

extension MirachAPI {
    /// Fire-and-forget (S5): a lost event is not worth an error, and never changes the screen.
    func registrar(_ evento: EventoProducto, ocurridoEn: Date = .now) async {
        try? await enviarEvento(evento, ocurridoEn: ocurridoEn)
    }
}
