import Foundation

/// One question of the help screen.
struct PreguntaFrecuente: Equatable, Identifiable {
    enum Respuesta: Equatable {
        /// Pushes the per-bank download guide.
        case abreGuia
        case texto(String)
        /// A text whose "Política de privacidad" opens the privacy page.
        case conPoliticaDePrivacidad(String)
    }

    let pregunta: String
    let respuesta: Respuesta
    var id: String { pregunta }
}

/// The words and the pure logic of "Ayuda y soporte" (SOP-01, SOP-02); the same copy as Android.
@MainActor
enum AyudaContenido {
    static let perfilRowTitle = "Ayuda y soporte"
    static let titulo = "Ayuda y soporte"
    static let preguntasTitulo = "Preguntas frecuentes"
    static let politicaDePrivacidad = "Política de privacidad"

    // MARK: contact (SOP-01)

    /// The address the landing's /soporte publishes (`CONTACT.email` in `apps/landing/src/config.ts`).
    static let soporteEmail = "jorgeretamalaburto@gmail.com"
    static let contactoTitulo = "Contacto"
    static let contactoTexto = "¿Tienes un problema o una sugerencia? Escríbenos."
    static let escribirBoton = "Escribir a soporte"
    static let sinCorreoMensaje = "No encontramos una app de correo. Escríbenos a \(soporteEmail)."
    private static let asunto = "Soporte Mirach"

    /// The mail carries the address, the subject and the app version: no account or financial data.
    static func mailtoURL(version: String, build: String) -> URL {
        let cuerpo = "\n\n—\nVersión de la app: \(version) (\(build)) · iOS"
        // Only unreserved characters stay as they are, so `&`, `+` or `=` can never split a value.
        let permitidos = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~")
        func codificar(_ texto: String) -> String {
            texto.addingPercentEncoding(withAllowedCharacters: permitidos) ?? ""
        }
        // The address is a constant and the rest is encoded: the string always parses.
        return URL(string: "mailto:\(soporteEmail)?subject=\(codificar(asunto))&body=\(codificar(cuerpo))")!
    }

    // MARK: version (S4)

    /// The same `CFBundleShortVersionString` the `X-App-Version` header sends, and the build.
    static func appVersion(_ bundle: Bundle = .main) -> (version: String, build: String) {
        (APIAuthMiddleware.bundleVersion(bundle), bundle.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "")
    }

    static func versionLabel(version: String, build: String) -> String { "Versión \(version) (\(build))" }

    // MARK: FAQ (SOP-02)

    static let privacidadURL = URL(string: LegalDocuments.privacidadURL)!

    static let preguntas: [PreguntaFrecuente] = [
        PreguntaFrecuente(pregunta: SubirCartolaViewModel.guideLink, respuesta: .abreGuia),
        PreguntaFrecuente(
            pregunta: "¿Qué bancos y archivos son compatibles?",
            respuesta: .texto("Trabajamos con cartolas de BancoEstado, Banco de Chile, BCI y Santander, en formato Excel o PDF, y de Itaú en PDF.")),
        PreguntaFrecuente(
            pregunta: "¿Necesito crear una cuenta?",
            respuesta: .texto("No. Puedes usar Mirach sin cuenta y después vincularla con Apple desde Perfil, sin perder tus datos.")),
        PreguntaFrecuente(
            pregunta: "¿Cómo elimino mi cuenta?",
            respuesta: .texto(
                "En Perfil, toca «\(PerfilViewModel.deleteAccountRowTitle)» y escribe \(PerfilViewModel.confirmationWord) "
                    + "para confirmar. Se borran tu cuenta y todos tus datos.")),
        PreguntaFrecuente(
            pregunta: "¿Qué datos guardan y cómo los protegen?",
            respuesta: .conPoliticaDePrivacidad("Lo detallamos en la \(politicaDePrivacidad).")),
    ]
}
