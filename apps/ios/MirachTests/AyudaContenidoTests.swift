import Foundation
import Testing
@testable import Mirach

/// "Ayuda y soporte" (SOP-01, SOP-02): the mail, the version and the FAQ, copy mirrored by Android.
@MainActor
struct AyudaContenidoTests {
    // MARK: mailto (SOP-01)

    @Test func mailtoCarriesOnlyTheAddressTheSubjectAndTheVersionLine() throws {
        let url = AyudaContenido.mailtoURL(version: "0.3.0", build: "14")

        #expect(url.absoluteString == "mailto:jorgeretamalaburto@gmail.com?subject=Soporte%20Mirach"
            + "&body=%0A%0A%E2%80%94%0AVersi%C3%B3n%20de%20la%20app%3A%200.3.0%20%2814%29%20%C2%B7%20iOS")
    }

    @Test func mailtoDecodesToTheSpecBody() throws {
        let url = AyudaContenido.mailtoURL(version: "1.2.3", build: "7")
        let parts = try #require(URLComponents(url: url, resolvingAgainstBaseURL: false))
        let items = Dictionary(uniqueKeysWithValues: (parts.queryItems ?? []).map { ($0.name, $0.value ?? "") })

        #expect(parts.scheme == "mailto")
        #expect(parts.path == AyudaContenido.soporteEmail)
        #expect(items.keys.sorted() == ["body", "subject"])
        #expect(items["subject"] == "Soporte Mirach")
        #expect(items["body"] == "\n\n—\nVersión de la app: 1.2.3 (7) · iOS")
    }

    @Test func supportAddressIsTheLandingContact() {
        #expect(AyudaContenido.soporteEmail == "jorgeretamalaburto@gmail.com")
    }

    // MARK: version (S4)

    @Test func versionLabelShowsVersionAndBuild() {
        #expect(AyudaContenido.versionLabel(version: "0.3.0", build: "14") == "Versión 0.3.0 (14)")
    }

    @Test func appVersionReadsTheSameBundleKeysAsTheApiHeader() {
        let current = AyudaContenido.appVersion()

        #expect(current.version == APIAuthMiddleware.bundleVersion())
        #expect(current.build == (Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? ""))
    }

    // MARK: FAQ (SOP-02)

    @Test func faqHasTheFiveQuestionsInOrder() {
        #expect(AyudaContenido.preguntas.map(\.pregunta) == [
            "¿Cómo descargo mi cartola?",
            "¿Qué bancos y archivos son compatibles?",
            "¿Necesito crear una cuenta?",
            "¿Cómo elimino mi cuenta?",
            "¿Qué datos guardan y cómo los protegen?",
        ])
    }

    @Test func onlyTheFirstQuestionOpensTheGuide() {
        #expect(AyudaContenido.preguntas.map { $0.respuesta == .abreGuia } == [true, false, false, false, false])
        #expect(AyudaContenido.preguntas[0].pregunta == SubirCartolaViewModel.guideLink)
    }

    @Test func faqAnswersAreTheSpecCopy() {
        let respuestas = AyudaContenido.preguntas.dropFirst().map(\.respuesta)

        #expect(respuestas == [
            .texto("Trabajamos con cartolas de BancoEstado, Banco de Chile, BCI y Santander, en formato Excel o PDF, y de Itaú en PDF."),
            .texto("No. Puedes usar Mirach sin cuenta y después vincularla con Apple desde Perfil, sin perder tus datos."),
            .texto("En Perfil, toca «Eliminar cuenta» y escribe ELIMINAR para confirmar. Se borran tu cuenta y todos tus datos."),
            .conPoliticaDePrivacidad("Lo detallamos en la Política de privacidad."),
        ])
    }

    @Test func deleteAnswerQuotesTheRowAndTheWordTheScreenAsks() {
        #expect(PerfilViewModel.deleteAccountRowTitle == "Eliminar cuenta")
        #expect(AyudaContenido.preguntas[3].respuesta == .texto(
            "En Perfil, toca «\(PerfilViewModel.deleteAccountRowTitle)» y escribe \(PerfilViewModel.confirmationWord) "
                + "para confirmar. Se borran tu cuenta y todos tus datos."))
    }

    @Test func privacyLinkUsesTheLegalDocumentsConstant() {
        #expect(AyudaContenido.privacidadURL.absoluteString == LegalDocuments.privacidadURL)
    }

    // MARK: Perfil row (S1)

    @Test func perfilRowTitle() {
        #expect(AyudaContenido.perfilRowTitle == "Ayuda y soporte")
        #expect(AyudaContenido.titulo == "Ayuda y soporte")
    }

    // MARK: contact copy (S3)

    @Test func contactCopy() {
        #expect(AyudaContenido.contactoTitulo == "Contacto")
        #expect(AyudaContenido.contactoTexto == "¿Tienes un problema o una sugerencia? Escríbenos.")
        #expect(AyudaContenido.escribirBoton == "Escribir a soporte")
        #expect(AyudaContenido.sinCorreoMensaje
            == "No encontramos una app de correo. Escríbenos a jorgeretamalaburto@gmail.com.")
    }
}
