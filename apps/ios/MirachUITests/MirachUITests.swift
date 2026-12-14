import XCTest

final class MirachUITests: XCTestCase {
    // Launch arguments. They must match the constants in AppEnvironment (the UI test
    // bundle cannot import app code, so the literals are duplicated on purpose).
    private let stubbedClient = "-uiTestStubbedClient"   // canned API instead of the network
    private let savedSession = "-uiTestSavedSession"     // start as if already signed in
    private let missingAPIKey = "-uiTestMissingAPIKey"   // pretend the client key is empty
    private let passwordLogin = "-uiTestPasswordLogin"   // the server enables the review password form
    private let bankLimit = "-uiTestBankLimit" // the free account already uses the banks its plan allows
    private let noCartolasConsent = "-uiTestNoCartolasConsent" // the statement consent is not accepted yet

    override func setUp() {
        continueAfterFailure = false
    }

    private func launch(_ extraArguments: [String] = []) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments += [stubbedClient] + extraArguments
        app.launch()
        return app
    }

    // Sign in with Apple itself cannot be automated (it needs the system sheet and an
    // Apple ID), so these tests cover everything around it.

    @MainActor
    func testLaunchWithoutSessionShowsTheAppleButton() {
        let app = launch()

        XCTAssertTrue(app.buttons["signin.apple"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["signedin.signOut"].exists)
    }

    @MainActor
    func testWelcomeShowsWhatContinuingAccepts() {
        let app = launch()

        let legal = element(app, "signin.legal")
        XCTAssertTrue(legal.waitForExistence(timeout: 10))
        XCTAssertTrue(legal.label.contains("Política de privacidad"))
        XCTAssertTrue(legal.label.contains("No pedimos claves de tu banco"))
    }

    @MainActor
    func testPasswordFormIsHiddenUnlessTheServerEnablesIt() {
        let app = launch()

        XCTAssertTrue(app.buttons["signin.apple"].waitForExistence(timeout: 10))
        XCTAssertFalse(element(app, "signin.password.toggle").exists)
        XCTAssertFalse(element(app, "signin.email").exists)
    }

    /// Opens the review form and fills it; the toggle hides the form until asked for.
    private func fillPasswordForm(_ app: XCUIApplication, email: String, password: String) {
        let toggle = app.buttons["signin.password.toggle"]
        XCTAssertTrue(toggle.waitForExistence(timeout: 10))
        XCTAssertFalse(element(app, "signin.email").exists, "the form stays closed until asked for")
        toggle.tap()
        let emailField = element(app, "signin.email")
        XCTAssertTrue(emailField.waitForExistence(timeout: 10))
        emailField.typeWhenFocused(email)
        element(app, "signin.password").typeWhenFocused(password)
        app.buttons["signin.password.submit"].tap()
    }

    @MainActor
    func testReviewerSignsInWithEmailAndPassword() {
        let app = launch([passwordLogin])

        fillPasswordForm(app, email: "revisor@example.com", password: "correcta")

        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["signin.apple"].exists)
    }

    @MainActor
    func testWrongPasswordShowsTheMessageAndKeepsTheFields() {
        let app = launch([passwordLogin])

        fillPasswordForm(app, email: "revisor@example.com", password: "equivocada")

        XCTAssertTrue(element(app, "signin.error").waitForExistence(timeout: 10))
        XCTAssertEqual(element(app, "signin.error").label, "Correo o contraseña incorrectos")
        XCTAssertEqual(element(app, "signin.email").value as? String, "revisor@example.com")
        XCTAssertTrue(app.buttons["signin.password.submit"].isEnabled, "the password is kept, so retrying is possible")
        XCTAssertFalse(app.staticTexts["resumen.month"].exists)
    }

    /// A fixture file from this test bundle, handed to the app through a Debug-only launch
    /// argument (the system document picker cannot be driven reliably by XCUITest).
    private func launchWithFixture(_ name: String, _ ext: String, _ extra: [String] = []) throws -> XCUIApplication {
        let url = try XCTUnwrap(Bundle(for: MirachUITests.self).url(forResource: name, withExtension: ext))
        return launch([savedSession, "-uiTestFixturePath", url.path] + extra)
    }

    private func openSubirTab(_ app: XCUIApplication) {
        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
        app.tabBars.buttons["Agregar"].tap()
        let upload = app.buttons["agregar.subir"]
        XCTAssertTrue(upload.waitForExistence(timeout: 10))
        upload.tap()
    }

    /// Taps the fixture button once it exists: right after the tab switch it may not be built yet.
    private func tapFixture(_ app: XCUIApplication) {
        let fixture = app.buttons["subir.fixture"]
        XCTAssertTrue(fixture.waitForExistence(timeout: 10))
        fixture.tap()
    }

    private func element(_ app: XCUIApplication, _ identifier: String) -> XCUIElement {
        app.descendants(matching: .any)[identifier].firstMatch
    }

    /// Scrolls the review list until `row` is hittable and inside the free area. XCUITest's own
    /// scroll can leave the row under the navigation bar and the pinned section header, where a tap
    /// lands on a neighbour; on a tall screen a built row can also sit below the action bar, where a
    /// tap lands on the tab bar. The free area is below the bar and the header, above the action bar.
    private func scrollReviewRowIntoFreeArea(_ app: XCUIApplication, _ row: XCUIElement) {
        let header = app.descendants(matching: .any)
            .matching(NSPredicate(format: "identifier BEGINSWITH 'review.section.'")).firstMatch
        let topEdge = app.navigationBars.firstMatch.frame.maxY + (header.exists ? header.frame.height : 0)
        let bottomEdge = app.buttons["review.confirm"].frame.minY
        var moves = 0
        while !(row.isHittable && row.frame.minY >= topEdge && row.frame.maxY <= bottomEdge) && moves < 6 {
            if row.frame.minY < topEdge { app.swipeDown() } else { app.swipeUp() }
            moves += 1
        }
        XCTAssertTrue(row.frame.minY >= topEdge && row.frame.maxY <= bottomEdge, "row never reached the free area")
    }

    /// The first-use onboarding (PER-01): an account created with "Continuar sin cuenta" walks
    /// income, profile and the first-statement invitation, and lands where it chose.
    @MainActor
    func testANewAccountWithoutSignInWalksTheOnboarding() {
        let app = launch()

        let anonymous = app.buttons["signin.anonymous"]
        XCTAssertTrue(anonymous.waitForExistence(timeout: 10))
        anonymous.tap()

        // Step 1: the income, typed as digits and shown with thousands.
        XCTAssertTrue(element(app, "onboarding.income.title").waitForExistence(timeout: 10))
        XCTAssertEqual(element(app, "onboarding.progress").label, "Paso 1 de 3")
        XCTAssertFalse(app.buttons["onboarding.income.continue"].isEnabled)
        XCTAssertTrue(app.buttons["onboarding.income.skip"].exists)
        let field = app.textFields["onboarding.income.field"]
        field.tap()
        field.typeText("1200000")
        XCTAssertEqual(field.value as? String, "$1.200.000")
        app.buttons["onboarding.income.continue"].tap()

        // Step 2: the recommended profile comes selected; back keeps the income.
        XCTAssertTrue(element(app, "onboarding.profile.title").waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["perfilPresupuesto.card.50_30_20"].isSelected)
        app.buttons["onboarding.back"].tap()
        XCTAssertEqual(app.textFields["onboarding.income.field"].value as? String, "$1.200.000")
        app.buttons["onboarding.income.continue"].tap()
        app.buttons["perfilPresupuesto.card.65_20_15"].tap()
        XCTAssertTrue(app.buttons["perfilPresupuesto.card.65_20_15"].isSelected)
        app.buttons["onboarding.profile.continue"].tap()

        // Step 3: «Ahora no» leaves the person in Inicio, and the onboarding is over.
        XCTAssertTrue(element(app, "onboarding.statement.title").waitForExistence(timeout: 5))
        XCTAssertEqual(element(app, "onboarding.progress").label, "Paso 3 de 3")
        XCTAssertTrue(app.buttons["onboarding.statement.upload"].exists)
        app.buttons["onboarding.statement.later"].tap()

        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
        XCTAssertFalse(element(app, "onboarding.statement.title").exists)
    }

    @MainActor
    func testLaunchWithSavedSessionShowsTheResumen() {
        let app = launch([savedSession])

        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
        XCTAssertEqual(app.staticTexts["resumen.month"].label, "Septiembre de 2026")
        // The three buckets, by their official names, each with its state word when it has one
        // (the stub gives Necesidades and Deseos "Cerca" and Ahorro none).
        // Identifiers use the API value; the visible label is the official name ("Deseos" shows as "Gustos").
        for (apiName, expected) in [("Necesidades", "Necesidades. Cerca. "), ("Deseos", "Gustos. Cerca. "), ("Ahorro", "Ahorro. ")] {
            let row = element(app, "resumen.bucket.\(apiName)")
            XCTAssertTrue(row.exists, "missing bucket bar \(apiName)")
            XCTAssertTrue(row.label.hasPrefix(expected), "bar label: \(row.label)")
        }
        // The traffic light is shown again: the old product-decision words never come back, and the
        // stub's month is "cerca", so the verdict headline says so.
        for text in ["Estado del mes", "Muy Saludable", "Saludable", "En peligro", "Sin datos"] {
            let anywhere = NSPredicate(format: "label CONTAINS %@", text)
            XCTAssertEqual(app.descendants(matching: .any).matching(anywhere).count, 0, "found \(text)")
        }
        XCTAssertTrue(element(app, "resumen.verdict").label.contains("Cerca del límite"), "verdict: \(element(app, "resumen.verdict").label)")
        // The legend of the half donut sits next to the bars; the donut itself is hidden from VoiceOver.
        XCTAssertEqual(element(app, "resumen.legend").label, "Anillo de afuera: tu mes. Anillo de adentro: tu meta.")
        XCTAssertEqual(
            element(app, "resumen.ingreso").label, "Ingresos del mes. Ingreso de $1.850.000, detectado",
            "the income row says where the base comes from"
        )
        // The discreet API version line kept from the first screen (stubbed value).
        XCTAssertTrue(app.staticTexts["signedin.apiVersion"].waitForExistence(timeout: 10))

        // "Cerrar sesión" lives in Perfil now: the temporary menu is gone.
        XCTAssertFalse(app.buttons["resumen.menu"].exists)
        XCTAssertFalse(app.buttons["signedin.signOut"].exists)
    }

    // MARK: Movimientos

    @MainActor
    func testMovimientosTabIsAnAccordionWithOnePaneOpenAndAVisibleMoverButtonThatOpensTheSheet() {
        let app = launch([savedSession])
        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))

        app.tabBars.buttons["Movimientos"].tap()

        for apiName in ["Necesidades", "Deseos", "Ahorro"] {
            XCTAssertTrue(element(app, "movimientos.pane.\(apiName)").waitForExistence(timeout: 10), "missing pane \(apiName)")
        }
        XCTAssertEqual(app.staticTexts["movimientos.month"].label, "Septiembre de 2026")

        // Only Necesidades is open at first: its movements show, those of Gustos do not.
        let move = app.buttons["movimientos.move.t-d1"]
        XCTAssertTrue(app.buttons["movimientos.move.t-n1"].waitForExistence(timeout: 10))
        XCTAssertFalse(move.exists)
        let gustos = element(app, "movimientos.header.Deseos")
        XCTAssertEqual(gustos.value as? String, "Cerrado")

        // Opening Gustos closes Necesidades; the three headers stay on screen.
        gustos.tap()
        XCTAssertTrue(move.waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["movimientos.move.t-n1"].exists)
        XCTAssertEqual(gustos.value as? String, "Abierto")
        for apiName in ["Necesidades", "Deseos", "Ahorro"] {
            XCTAssertTrue(element(app, "movimientos.header.\(apiName)").isHittable, "header \(apiName) is off screen")
        }
        XCTAssertEqual(move.label, "Mover")
        move.tap()
        XCTAssertTrue(element(app, "detalle.sheet").waitForExistence(timeout: 10))
    }

    /// MOV-09: the sheet of a movement typed by hand offers «Eliminar movimiento»; one from a cartola does not.
    @MainActor
    func testDeletingAManualMovementAsksForConfirmationAndRemovesItsRow() {
        let app = launch([savedSession])
        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
        app.tabBars.buttons["Movimientos"].tap()
        element(app, "movimientos.header.Deseos").tap()
        let cartola = app.buttons["movimientos.move.t-d1"]
        XCTAssertTrue(cartola.waitForExistence(timeout: 10))
        cartola.tap()
        XCTAssertTrue(app.buttons["detalle.sheet.ignore"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["detalle.sheet.delete"].exists, "a cartola movement is not deleted from here")
        app.buttons["detalle.sheet.cancel"].tap()

        let manual = app.buttons["movimientos.move.t-d2"]
        XCTAssertTrue(manual.waitForExistence(timeout: 10))
        manual.tap()
        let delete = app.buttons["detalle.sheet.delete"]
        XCTAssertTrue(delete.waitForExistence(timeout: 10))
        delete.tap()

        // The confirmation says what it costs; cancelling keeps everything.
        XCTAssertTrue(app.alerts["¿Eliminar este movimiento?"].waitForExistence(timeout: 10))
        app.alerts.buttons["Cancelar"].tap()
        XCTAssertTrue(app.buttons["detalle.sheet.delete"].waitForExistence(timeout: 10))
        app.buttons["detalle.sheet.delete"].tap()
        XCTAssertTrue(app.alerts["¿Eliminar este movimiento?"].waitForExistence(timeout: 10))
        app.alerts.buttons["Eliminar"].tap()

        let notice = element(app, "movimientos.notice")
        XCTAssertTrue(notice.waitForExistence(timeout: 10))
        XCTAssertEqual(notice.label, "Movimiento eliminado")
        XCTAssertFalse(element(app, "detalle.sheet").exists, "the sheet closes")
        XCTAssertFalse(app.buttons["movimientos.move.t-d2"].waitForExistence(timeout: 2), "the row is gone")
        XCTAssertFalse(app.buttons["movimientos.undo"].exists, "there is nothing to undo")
    }

    @MainActor
    func testIgnoringAMovementMarksItsRowAndUndoCountsItAgain() {
        let app = launch([savedSession])
        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
        app.tabBars.buttons["Movimientos"].tap()
        element(app, "movimientos.header.Deseos").tap()
        let move = app.buttons["movimientos.move.t-d1"]
        XCTAssertTrue(move.waitForExistence(timeout: 10))
        XCTAssertFalse(element(app, "movimientos.ignored.t-d1").exists)

        move.tap()
        let ignore = app.buttons["detalle.sheet.ignore"]
        XCTAssertTrue(ignore.waitForExistence(timeout: 10))
        XCTAssertEqual(ignore.label, "Ignorar movimiento")
        ignore.tap()

        let notice = element(app, "movimientos.notice")
        XCTAssertTrue(notice.waitForExistence(timeout: 10))
        XCTAssertEqual(notice.label, "Movimiento ignorado")
        XCTAssertFalse(element(app, "detalle.sheet").exists, "the sheet closes")
        XCTAssertTrue(element(app, "movimientos.ignored.t-d1").waitForExistence(timeout: 10))
        XCTAssertEqual(element(app, "movimientos.ignored.t-d1").label, "Ignorado")
        XCTAssertTrue(element(app, "movimientos.row.t-d1").label.hasSuffix("ignorado, no cuenta en los totales"))

        let undo = app.buttons["movimientos.undo"]
        XCTAssertEqual(undo.label, "Deshacer")
        undo.tap()

        expectation(for: NSPredicate(format: "exists == false"), evaluatedWith: element(app, "movimientos.ignored.t-d1"))
        waitForExpectations(timeout: 10)
        XCTAssertFalse(element(app, "movimientos.notice").exists, "undoing leaves no notice")
        XCTAssertFalse(element(app, "movimientos.row.t-d1").label.contains("ignorado"))
    }

    // MARK: Perfil

    private func openPerfilTab(_ app: XCUIApplication) {
        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
        app.tabBars.buttons["Perfil"].tap()
    }

    /// Scrolls Perfil until the row is on screen, then opens it.
    private func openPerfilRow(_ app: XCUIApplication, _ id: String) {
        let row = app.buttons[id]
        XCTAssertTrue(row.waitForExistence(timeout: 10))
        var swipes = 0
        while !row.isHittable && swipes < 6 {
            app.swipeUp()
            swipes += 1
        }
        row.tap()
    }

    /// Screen 48 (PER-02): opens from Perfil with the current income, saves a new one and goes back.
    @MainActor
    func testPerfilOpensIngresoMensualAndSavingGoesBack() {
        let app = launch([savedSession])
        openPerfilTab(app)
        openPerfilRow(app, "perfil.ingreso")

        XCTAssertTrue(element(app, "ingresoMensual.note").waitForExistence(timeout: 10))
        let field = app.textFields["ingresoMensual.field"]
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        XCTAssertEqual(field.value as? String, "$1.850.000", "the current income, grouped")
        XCTAssertFalse(app.buttons["ingresoMensual.save"].isEnabled, "no changes yet")
        field.tap()
        field.typeText("0")
        XCTAssertTrue(app.buttons["ingresoMensual.save"].isEnabled)
        app.buttons["ingresoMensual.save"].tap()

        XCTAssertTrue(app.buttons["perfil.ingreso"].waitForExistence(timeout: 10), "back in Perfil")
        XCTAssertFalse(element(app, "ingresoMensual.note").exists)
    }

    /// Screen 51 (PER-08): opens from Perfil with the current day, picks another and goes back.
    @MainActor
    func testPerfilOpensInicioDelMesAndSavingGoesBack() {
        let app = launch([savedSession])
        openPerfilTab(app)
        openPerfilRow(app, "perfil.inicioMes")

        XCTAssertTrue(element(app, "inicioMes.note").waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["inicioMes.save"].isEnabled, "no changes yet")
        let wheel = app.pickerWheels.firstMatch
        XCTAssertTrue(wheel.waitForExistence(timeout: 5))
        XCTAssertEqual(wheel.value as? String, "1")
        wheel.adjust(toPickerWheelValue: "25")
        XCTAssertTrue(app.buttons["inicioMes.save"].isEnabled)
        app.buttons["inicioMes.save"].tap()

        XCTAssertTrue(app.buttons["perfil.inicioMes"].waitForExistence(timeout: 10), "back in Perfil")
        XCTAssertFalse(element(app, "inicioMes.note").exists)
    }

    @MainActor
    func testPerfilShowsTheProfileAndSignOutReturnsToSignIn() {
        let app = launch([savedSession])
        openPerfilTab(app)

        // The name field grows with the text, so it may be a text view: look it up by identifier.
        let name = element(app, "perfil.nombre")
        XCTAssertTrue(name.waitForExistence(timeout: 10))
        XCTAssertTrue(name.isHittable)
        XCTAssertEqual(name.value as? String, "Persona de prueba")
        XCTAssertTrue(element(app, "perfil.email").label.contains("persona@example.com"))
        XCTAssertFalse(app.buttons["perfil.save"].isEnabled, "no changes yet")

        app.buttons["perfil.signOut"].tap()

        XCTAssertTrue(app.buttons["signin.apple"].waitForExistence(timeout: 10))
        XCTAssertFalse(element(app, "signin.notice").exists, "a plain sign-out leaves no notice")
    }

    /// SOP-01, SOP-02: "Ayuda y soporte" opens from Perfil with the FAQ, the contact and the version.
    @MainActor
    func testPerfilOpensAyudaYSoporteWithTheFaqAndTheVersion() {
        let app = launch([savedSession])
        openPerfilTab(app)
        openPerfilRow(app, "perfil.ayuda")

        XCTAssertTrue(app.staticTexts["¿Qué bancos y archivos son compatibles?"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["ayuda.guia"].exists)
        XCTAssertTrue(app.buttons["ayuda.escribir"].exists)
        XCTAssertTrue(element(app, "ayuda.email").exists)
        XCTAssertTrue(element(app, "ayuda.version").label.hasPrefix("Versión "))
    }

    @MainActor
    func testPerfilOpensThePlansWithTheThreeProductsAndRestoreFindsNothing() {
        let app = launch([savedSession])
        openPerfilTab(app)
        XCTAssertTrue(element(app, "perfil.plan").waitForExistence(timeout: 10))
        XCTAssertTrue(element(app, "perfil.plan").label.contains("Plan gratis"))

        app.buttons["perfil.planes"].tap()

        let anual = app.buttons["planes.comprar.plus_anual"]
        XCTAssertTrue(anual.waitForExistence(timeout: 10))
        XCTAssertEqual(anual.label, "Suscribirme por $14.990 al año")
        XCTAssertEqual(app.buttons["planes.comprar.plus_mensual"].label, "Suscribirme por $1.990 al mes")
        XCTAssertEqual(app.buttons["planes.comprar.plus_fundador"].label, "Comprar por $39.990")

        app.buttons["planes.restaurar"].tap()

        let aviso = element(app, "planes.aviso")
        XCTAssertTrue(aviso.waitForExistence(timeout: 10))
        XCTAssertEqual(aviso.label, "No encontramos compras para restaurar.")
    }

    @MainActor
    func testEditingTheNameEnablesSaveAndConfirmsIt() {
        let app = launch([savedSession])
        openPerfilTab(app)
        let name = element(app, "perfil.nombre")
        XCTAssertTrue(name.waitForExistence(timeout: 10))
        XCTAssertTrue(name.isHittable)

        name.tap()
        name.typeWhenFocused(" Dos")
        XCTAssertTrue(app.buttons["perfil.save"].isEnabled)
        app.buttons["perfil.save"].tap()

        XCTAssertTrue(element(app, "perfil.saved").waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["perfil.save"].isEnabled)
    }

    @MainActor
    func testReturnInTheNameSavesItWithoutAddingALine() {
        let app = launch([savedSession])
        openPerfilTab(app)
        let name = element(app, "perfil.nombre")
        XCTAssertTrue(name.waitForExistence(timeout: 10))
        XCTAssertTrue(name.isHittable)

        name.tap()
        name.typeWhenFocused(" Dos\n")

        XCTAssertTrue(element(app, "perfil.saved").waitForExistence(timeout: 10))
        // Where the caret lands is up to the system; what matters is that no line was added.
        let value = name.value as? String ?? ""
        XCTAssertTrue(value.contains("Dos"))
        XCTAssertFalse(value.contains("\n"), "no newline in the field")
    }

    @MainActor
    func testDeletingTheAccountNeedsTheTypedWordAndReturnsToSignInWithANotice() {
        let app = launch([savedSession])
        openPerfilTab(app)
        XCTAssertTrue(app.buttons["perfil.delete"].waitForExistence(timeout: 10))
        app.buttons["perfil.delete"].tap()

        let field = app.textFields["perfil.delete.field"]
        XCTAssertTrue(field.waitForExistence(timeout: 10))
        field.tap()
        let confirm = app.buttons["perfil.delete.confirm"]
        XCTAssertFalse(confirm.isEnabled)
        field.typeWhenFocused("ELIMINA")
        XCTAssertFalse(confirm.isEnabled, "a partial word does not count")
        field.typeWhenFocused("R")
        XCTAssertTrue(confirm.isEnabled)
        confirm.tap()

        XCTAssertTrue(app.buttons["signin.apple"].waitForExistence(timeout: 10))
        XCTAssertEqual(element(app, "signin.notice").label, "Tu cuenta y tus datos se eliminaron")
    }

    @MainActor
    func testExportingTheDataOpensTheShareSheet() {
        let app = launch([savedSession])
        openPerfilTab(app)
        let export = app.buttons["perfil.export"]
        XCTAssertTrue(export.waitForExistence(timeout: 10))
        XCTAssertTrue(export.label.contains("Exportar mis datos"))
        XCTAssertTrue(export.label.contains("Descarga tus movimientos en un archivo CSV."))
        XCTAssertTrue(app.buttons["perfil.delete"].exists)

        export.tap()

        // The sheet we present around the system share UI. The system's own
        // identifiers inside it change between iOS versions (CI runs an older
        // one than local), so only our identifier is asserted.
        XCTAssertTrue(element(app, "perfil.export.share").waitForExistence(timeout: 15), "the share sheet is presented")
    }

    @MainActor
    func testDeleteAccountIsReachableAtTheLargestTextSize() {
        let app = launch([savedSession, "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL"])
        openPerfilTab(app)
        let delete = app.buttons["perfil.delete"]
        XCTAssertTrue(delete.waitForExistence(timeout: 10))

        // It may start under the tab bar; scrolling must bring it clear of it.
        var scrolls = 0
        while !delete.isHittable && scrolls < 5 { app.swipeUp(); scrolls += 1 }

        XCTAssertTrue(delete.isHittable)
    }

    @MainActor
    func testCancellingTheDeletionKeepsThePersonSignedIn() {
        let app = launch([savedSession])
        openPerfilTab(app)
        app.buttons["perfil.delete"].tap()
        XCTAssertTrue(app.buttons["perfil.delete.cancel"].waitForExistence(timeout: 10))

        app.buttons["perfil.delete.cancel"].tap()

        XCTAssertTrue(app.buttons["perfil.signOut"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["signin.apple"].exists)
    }

    @MainActor
    func testGoingBackTwoMonthsReachesTheEmptyMonthAndTheSelectorStaysUsable() {
        let app = launch([savedSession])
        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))

        app.buttons["Mes anterior"].tap()
        XCTAssertTrue(app.staticTexts["Agosto de 2026"].waitForExistence(timeout: 10))
        app.buttons["Mes anterior"].tap()

        XCTAssertTrue(app.staticTexts["Julio de 2026"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["Todavía no hay datos este mes"].exists)
        XCTAssertTrue(element(app, "resumen.empty").exists, "the empty state is one VoiceOver element")
        XCTAssertTrue(app.buttons["resumen.upload"].exists, "the button stays a separate element")
        XCTAssertFalse(app.buttons["Mes anterior"].isEnabled)
        XCTAssertTrue(app.buttons["Mes siguiente"].isEnabled)
    }

    // MARK: Detalle de bucket

    private func openDeseos(_ app: XCUIApplication) {
        let row = element(app, "resumen.bucket.Deseos")
        XCTAssertTrue(row.waitForExistence(timeout: 10))
        let header = element(app, "detalle.header")
        // On the slow CI runner a tap that lands while the Resumen is still settling
        // (its first load re-renders the rows) can be dropped. Tap again once if the
        // detail did not open; a second miss is a real failure.
        for _ in 0..<2 {
            if row.isHittable { row.tap() }
            if header.waitForExistence(timeout: 10) { return }
        }
        XCTFail("Tapping the Deseos row did not open its detail")
    }

    @MainActor
    func testTappingABucketOpensItsMovementsGroupedByCategory() {
        let app = launch([savedSession])
        openDeseos(app)

        // The groups of Deseos, biggest first and «Sin categoría» last, and the month it came from.
        XCTAssertTrue(app.navigationBars["Gustos"].exists)
        XCTAssertEqual(app.staticTexts["detalle.month"].label, "Septiembre de 2026")
        let rest = element(app, "detalle.group.stub-des-rest")
        let susc = element(app, "detalle.group.stub-des-susc")
        let none = element(app, "detalle.group.sin-categoria")
        XCTAssertTrue(rest.exists && susc.exists)
        XCTAssertTrue(rest.label.hasPrefix("Restaurantes. 2 movimientos"), rest.label)
        XCTAssertLessThan(rest.frame.minY, susc.frame.minY)
        var scrolls = 0
        while !none.exists && scrolls < 4 { app.swipeUp(); scrolls += 1 }
        XCTAssertTrue(none.exists, "«Sin categoría» group missing")
        XCTAssertTrue(element(app, "detalle.row.t-d5").exists)
        // The traffic light is hidden in v1: no state label here either.
        for text in ["Muy Saludable", "Saludable", "En peligro", "Estado del mes"] {
            XCTAssertEqual(app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", text)).count, 0)
        }
    }

    @MainActor
    func testGoingBackFromTheDetailKeepsTheMonthTheSummaryWasOn() {
        let app = launch([savedSession])
        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
        app.buttons["Mes anterior"].tap()
        XCTAssertTrue(app.staticTexts["Agosto de 2026"].waitForExistence(timeout: 10))

        element(app, "resumen.bucket.Deseos").tap()
        XCTAssertTrue(element(app, "detalle.month").waitForExistence(timeout: 10))
        XCTAssertEqual(app.staticTexts["detalle.month"].label, "Agosto de 2026")
        XCTAssertTrue(element(app, "detalle.empty").waitForExistence(timeout: 10))
        // The selector stays available in the empty month.
        XCTAssertTrue(app.buttons["Mes siguiente"].isEnabled)
        app.navigationBars.buttons.firstMatch.tap()

        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
        XCTAssertEqual(app.staticTexts["resumen.month"].label, "Agosto de 2026")
    }

    @MainActor
    func testMovingAMovementToAnotherCategoryOfTheSameBucketUpdatesTheGroups() {
        let app = launch([savedSession])
        openDeseos(app)

        // Netflix is in Suscripciones; Restaurantes is in the same bucket: no confirmation.
        element(app, "detalle.row.t-d3").tap()
        XCTAssertTrue(element(app, "detalle.sheet").waitForExistence(timeout: 10))
        let save = app.buttons["detalle.saveCategory"]
        XCTAssertFalse(save.isEnabled, "«Guardar» waits for a category")
        element(app, "detalle.category.stub-des-rest").tap()
        // Picking only selects: nothing is sent until «Guardar».
        XCTAssertTrue(element(app, "detalle.category.stub-des-rest").isSelected)
        XCTAssertTrue(element(app, "detalle.sheet").exists)
        XCTAssertFalse(element(app, "detalle.announcement").exists)
        save.tap()

        let announcement = element(app, "detalle.announcement")
        XCTAssertTrue(announcement.waitForExistence(timeout: 10))
        XCTAssertEqual(announcement.label, "Movida a Gustos · Restaurantes")
        XCTAssertFalse(element(app, "detalle.sheet").exists)
        XCTAssertTrue(element(app, "detalle.group.stub-des-rest").label.hasPrefix("Restaurantes. 3 movimientos"))
    }

    @MainActor
    func testMovingToAnotherBucketAsksFirstAndTheSummaryFollows() {
        let app = launch([savedSession])
        openDeseos(app)

        element(app, "detalle.row.t-d5").tap()
        XCTAssertTrue(element(app, "detalle.sheet").waitForExistence(timeout: 10))
        element(app, "detalle.category.stub-nec-super").tap()
        XCTAssertFalse(app.alerts["Cambiar de grupo"].exists, "picking alone asks nothing")
        let save = app.buttons["detalle.saveCategory"]
        save.tap()
        // Another bucket: nothing is sent until the person confirms.
        XCTAssertTrue(app.alerts["Cambiar de grupo"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.alerts.staticTexts["Este movimiento pasará de Gustos a Necesidades y cambiará el cálculo del mes."].exists)
        app.alerts.buttons["Cancelar"].tap()
        XCTAssertTrue(element(app, "detalle.sheet").exists, "cancelling keeps the sheet and the movement")
        XCTAssertTrue(element(app, "detalle.category.stub-nec-super").isSelected, "and the selection")

        save.tap()
        XCTAssertTrue(app.alerts["Cambiar de grupo"].waitForExistence(timeout: 10))
        app.alerts.buttons["Confirmar"].tap()

        let announcement = element(app, "detalle.announcement")
        XCTAssertTrue(announcement.waitForExistence(timeout: 10))
        XCTAssertEqual(announcement.label, "Movida a Necesidades · Supermercado")
        XCTAssertFalse(element(app, "detalle.row.t-d5").exists, "the movement left Deseos")
        app.navigationBars.buttons.firstMatch.tap()

        // Deseos was $610.400 and the moved movement was $384.020.
        let deseos = element(app, "resumen.bucket.Deseos")
        expectation(for: NSPredicate(format: "label CONTAINS %@", "$226.380"), evaluatedWith: deseos)
        waitForExpectations(timeout: 10)
    }

    @MainActor
    func testCreatingACategoryFromTheSheetMovesTheMovementIntoIt() {
        let app = launch([savedSession])
        openDeseos(app)
        element(app, "detalle.row.t-d5").tap()
        XCTAssertTrue(element(app, "detalle.sheet").waitForExistence(timeout: 10))

        element(app, "detalle.create").tap()
        let name = element(app, "category.name")
        XCTAssertTrue(name.waitForExistence(timeout: 10))
        // No pattern field here: patterns are added later from the category.
        XCTAssertFalse(element(app, "category.pattern").exists)
        name.tap()
        name.typeWhenFocused("Ropa")
        element(app, "category.bucket.Deseos").tap()
        app.buttons["category.save"].tap()

        // The new category comes back to the sheet selected; «Guardar» moves the movement.
        let save = app.buttons["detalle.saveCategory"]
        XCTAssertTrue(save.waitForExistence(timeout: 10))
        XCTAssertTrue(element(app, "detalle.category.stub-new-1").isSelected)
        XCTAssertFalse(element(app, "detalle.announcement").exists)
        save.tap()

        let announcement = element(app, "detalle.announcement")
        XCTAssertTrue(announcement.waitForExistence(timeout: 10))
        XCTAssertEqual(announcement.label, "Movida a Gustos · Ropa")
        XCTAssertTrue(element(app, "detalle.group.stub-new-1").exists)
    }

    @MainActor
    func testAtTheLargestTextSizeTheFirstMovementIsReachable() {
        let app = launch([savedSession, "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL"])
        let row = element(app, "resumen.bucket.Deseos")
        XCTAssertTrue(row.waitForExistence(timeout: 10))
        var scrolls = 0
        while !row.isHittable && scrolls < 6 { app.swipeUp(); scrolls += 1 }
        row.tap()
        XCTAssertTrue(element(app, "detalle.header").waitForExistence(timeout: 10))

        // The first movement of the first group (Restaurantes, biggest amount first).
        let first = element(app, "detalle.row.t-d1")
        var swipes = 0
        while !first.isHittable && swipes < 3 {
            app.swipeUp()
            swipes += 1
        }
        XCTAssertTrue(first.isHittable, "first movement not reachable within 3 swipes at the largest text size")
        first.tap()
        XCTAssertTrue(element(app, "detalle.sheet").waitForExistence(timeout: 10))
    }

    // MARK: Ingresos del mes

    @MainActor
    func testTappingTheIncomeCardOpensThatMonthsIncomes() {
        let app = launch([savedSession])
        let card = element(app, "resumen.ingreso")
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        card.tap()

        XCTAssertTrue(element(app, "ingresos.header").waitForExistence(timeout: 10))
        XCTAssertTrue(app.navigationBars["Ingresos"].exists)
        XCTAssertEqual(app.staticTexts["ingresos.month"].label, "Septiembre de 2026")
        // Total and count of the month, then every income with its origin; VoiceOver reads the sign.
        XCTAssertEqual(element(app, "ingresos.header").label, "Ingreso. Ingreso de $1.850.000. 4 movimientos")
        let salary = element(app, "ingresos.row.i-s1")
        XCTAssertTrue(salary.exists)
        XCTAssertTrue(salary.label.contains("Ingreso de $1.650.000"), salary.label)
        XCTAssertTrue(salary.label.hasSuffix("Banco de Chile"), salary.label)
        XCTAssertTrue(element(app, "ingresos.row.i-s3").label.hasSuffix("Manual"))
        // Read-only: no traffic light and no spend wording here either.
        XCTAssertEqual(app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", "Gasto")).count, 0)

        app.navigationBars.buttons.firstMatch.tap()
        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
    }

    @MainActor
    func testTheIncomesOpenForTheMonthTheSummaryWasOnAndTheSelectorReachesAnEmptyMonth() {
        let app = launch([savedSession])
        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
        app.buttons["Mes anterior"].tap()
        XCTAssertTrue(app.staticTexts["Agosto de 2026"].waitForExistence(timeout: 10))

        element(app, "resumen.ingreso").tap()
        XCTAssertTrue(element(app, "ingresos.header").waitForExistence(timeout: 10))
        XCTAssertEqual(app.staticTexts["ingresos.month"].label, "Agosto de 2026")
        XCTAssertTrue(element(app, "ingresos.row.i-a1").exists)
        XCTAssertFalse(element(app, "ingresos.row.i-s1").exists, "September's income showed up in August")

        app.buttons["Mes anterior"].tap()
        let empty = element(app, "ingresos.empty")
        XCTAssertTrue(empty.waitForExistence(timeout: 10))
        XCTAssertTrue(empty.label.contains("Sin ingresos en julio de 2026"), empty.label)
        XCTAssertTrue(app.buttons["Mes siguiente"].isEnabled)
    }

    @MainActor
    func testAtTheLargestTextSizeTheFirstIncomeIsReachable() {
        let app = launch([savedSession, "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL"])
        let card = element(app, "resumen.ingreso")
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        var scrolls = 0
        while !card.isHittable && scrolls < 6 { app.swipeUp(); scrolls += 1 }
        card.tap()
        XCTAssertTrue(element(app, "ingresos.header").waitForExistence(timeout: 10))

        let first = element(app, "ingresos.row.i-s1")
        var swipes = 0
        while !first.isHittable && swipes < 3 {
            app.swipeUp()
            swipes += 1
        }
        XCTAssertTrue(first.isHittable, "first income not reachable within 3 swipes at the largest text size")
    }

    @MainActor
    func testMissingAPIKeyShowsTheConfigurationErrorInsteadOfSignIn() {
        let app = launch([missingAPIKey])

        XCTAssertTrue(app.staticTexts["La app no está configurada correctamente"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["signin.apple"].exists)
    }

    // MARK: Agregar

    /// Screen 06: the tab is «Agregar» and offers both ways; the manual form shows the summary before
    /// saving (43) and a saved movement returns to the Resumen.
    @MainActor
    func testAgregarTabOffersBothWaysAndAManualExpenseIsSavedFromItsSummary() {
        let app = launch([savedSession])
        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.tabBars.buttons["Subir"].exists)

        app.tabBars.buttons["Agregar"].tap()
        XCTAssertTrue(app.buttons["agregar.subir"].waitForExistence(timeout: 10))
        app.buttons["agregar.manual"].tap()

        let amount = app.textFields["manual.monto"]
        XCTAssertTrue(amount.waitForExistence(timeout: 10))
        amount.tap()
        amount.typeText("1500")
        let description = app.textFields["manual.descripcion"]
        description.tap()
        description.typeText("Pan")
        app.buttons["manual.continuar"].tap()
        XCTAssertTrue(element(app, "manual.error.categoria").waitForExistence(timeout: 10), "an expense needs its category")

        let category = app.buttons["manual.categoria"]
        category.tap()
        let rest = app.buttons["manual.category.stub-des-rest"]
        XCTAssertTrue(rest.waitForExistence(timeout: 10))
        rest.tap()
        app.buttons["manual.continuar"].tap()

        XCTAssertTrue(element(app, "manual.resumen.titulo").waitForExistence(timeout: 10))
        XCTAssertEqual(element(app, "manual.resumen.monto").label, "Monto: $1.500")
        app.buttons["manual.guardar"].tap()
        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.tabBars.buttons["Resumen"].isSelected)
    }

    // MARK: Subir cartola

    @MainActor
    func testSubirExplainsTheBankLimitAndStillOffersTheFileAndThePlans() {
        let app = launch([savedSession, bankLimit])
        openSubirTab(app)

        let limit = element(app, "subir.bankLimit")
        XCTAssertTrue(limit.waitForExistence(timeout: 10))
        XCTAssertTrue(limit.label.contains("desde 2 bancos"))
        XCTAssertTrue(limit.label.contains("Banco de Chile y BancoEstado"))
        XCTAssertTrue(app.buttons["subir.chooseFile"].exists)
        XCTAssertTrue(limit.label.contains("Ver planes"))

        limit.tap()

        XCTAssertTrue(app.buttons["planes.restaurar"].waitForExistence(timeout: 10))
    }

    @MainActor
    func testSubirShowsNoBankLimitWhenThePlanHasNone() {
        let app = launch([savedSession])
        openSubirTab(app)

        XCTAssertTrue(app.buttons["subir.chooseFile"].waitForExistence(timeout: 10))
        XCTAssertFalse(element(app, "subir.bankLimit").exists)
    }

    @MainActor
    func testSubirTabShowsTheInstructionsAndTheChooseFileButton() {
        let app = launch([savedSession])
        openSubirTab(app)

        XCTAssertTrue(app.buttons["subir.chooseFile"].waitForExistence(timeout: 10))
        let instructions = element(app, "subir.instructions")
        XCTAssertTrue(instructions.exists)
        XCTAssertTrue(instructions.label.contains(".xlsx"))
        XCTAssertTrue(instructions.label.contains("10 MB"))
    }

    @MainActor
    func testWithoutTheConsentSubirAsksForItAndAcceptingOpensTheUpload() {
        let app = launch([savedSession, noCartolasConsent])
        openSubirTab(app)

        XCTAssertTrue(app.buttons["subir.consent.accept"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["Antes de subir tu cartola"].exists)
        XCTAssertTrue(app.buttons["subir.consent.decline"].exists)
        XCTAssertFalse(app.buttons["subir.chooseFile"].exists)

        app.buttons["subir.consent.accept"].tap()

        XCTAssertTrue(app.buttons["subir.chooseFile"].waitForExistence(timeout: 10))
        XCTAssertTrue(element(app, "subir.privacy").exists)
        XCTAssertFalse(app.buttons["subir.consent.accept"].exists)
    }

    @MainActor
    func testEmptyMonthUploadButtonOpensTheUploadFlow() {
        let app = launch([savedSession])
        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
        app.buttons["Mes anterior"].tap()
        XCTAssertTrue(app.staticTexts["Agosto de 2026"].waitForExistence(timeout: 10))
        app.buttons["Mes anterior"].tap()
        XCTAssertTrue(app.staticTexts["Julio de 2026"].waitForExistence(timeout: 10))

        app.buttons["resumen.upload"].tap()

        XCTAssertTrue(app.buttons["subir.chooseFile"].waitForExistence(timeout: 10))
    }

    @MainActor
    func testUploadingAFileAsIsShowsTheSuccessAndOffersTheSummary() throws {
        let app = try launchWithFixture("cartola-ejemplo", "xlsx")
        openSubirTab(app)

        tapFixture(app)
        XCTAssertTrue(app.buttons["subir.uploadAsIs"].waitForExistence(timeout: 10))
        XCTAssertTrue(element(app, "subir.summary").label.contains("Banco de Chile"))
        XCTAssertTrue(app.staticTexts["Nada se ha guardado aún."].exists)

        app.buttons["subir.uploadAsIs"].tap()
        XCTAssertTrue(element(app, "subir.success").waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["37 movimientos importados de Banco de Chile"].exists)
        XCTAssertTrue(app.staticTexts["5 duplicados omitidos"].exists)

        app.buttons["subir.viewSummary"].tap()
        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
    }

    /// Screen 04: the classification accordion opens bucket → category → movement, and with rows in
    /// Desconocido the review leads (the stub leaves rows 1, 7 and 8 without a suggestion).
    @MainActor
    func testThePreviewSummaryOpensBucketThenCategoryThenMovement() throws {
        let app = try launchWithFixture("cartola-ejemplo", "xlsx")
        openSubirTab(app)

        tapFixture(app)
        XCTAssertTrue(app.buttons["subir.review"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["3 movimientos quedaron en Desconocido"].exists)
        XCTAssertTrue(app.buttons["subir.uploadAsIs"].exists, "uploading as is stays available")
        XCTAssertFalse(element(app, "subir.fila.1").exists, "the accordion starts collapsed")

        element(app, "subir.bucket.Deseos").tap()
        XCTAssertTrue(element(app, "subir.categoria.stub-des-desc").waitForExistence(timeout: 5))
        XCTAssertFalse(element(app, "subir.fila.1").exists, "a category starts collapsed too")

        element(app, "subir.categoria.stub-des-desc").tap()
        XCTAssertTrue(element(app, "subir.fila.1").waitForExistence(timeout: 5))
        XCTAssertTrue(element(app, "subir.fila.1").label.contains("TRANSF A JUAN PEREZ"))
        XCTAssertFalse(element(app, "subir.fila.5").exists, "duplicates are not in the summary")
    }

    @MainActor
    func testDiscardAsksForConfirmationAndGoesBackToTheStart() throws {
        let app = try launchWithFixture("cartola-ejemplo", "xlsx")
        openSubirTab(app)
        tapFixture(app)
        XCTAssertTrue(app.buttons["subir.discard"].waitForExistence(timeout: 10))

        app.buttons["subir.discard"].tap()
        XCTAssertTrue(app.alerts.buttons["Seguir con la cartola"].waitForExistence(timeout: 5))
        app.alerts.buttons["Seguir con la cartola"].tap()
        XCTAssertTrue(app.buttons["subir.uploadAsIs"].exists, "cancelling the dialog keeps the decision")

        app.buttons["subir.discard"].tap()
        app.alerts.buttons["Descartar"].tap()
        XCTAssertTrue(app.buttons["subir.chooseFile"].waitForExistence(timeout: 10))
    }

    @MainActor
    func testAProtectedPdfAsksForThePasswordAndAcceptsTheRightOne() throws {
        let app = try launchWithFixture("cartola-protegida", "pdf")
        openSubirTab(app)

        tapFixture(app)
        let field = app.secureTextFields["subir.password"]
        XCTAssertTrue(field.waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["Este archivo está protegido. Ingresa su contraseña para continuar."].exists)

        field.typeWhenFocused("mala")
        app.buttons["subir.retry"].tap()
        XCTAssertTrue(app.staticTexts["La contraseña es incorrecta. Inténtalo de nuevo."].waitForExistence(timeout: 10))

        field.tap()
        field.typeWhenFocused("correcta")
        app.buttons["subir.retry"].tap()
        XCTAssertTrue(app.buttons["subir.uploadAsIs"].waitForExistence(timeout: 10))
    }

    // MARK: Revisar y editar

    @MainActor
    func testReviewingOneChangedCategoryIsConfirmedAsExactlyOneEdit() throws {
        let app = try launchWithFixture("cartola-ejemplo", "xlsx")
        openSubirTab(app)
        tapFixture(app)
        XCTAssertTrue(app.buttons["subir.review"].waitForExistence(timeout: 10))
        // The catalog loads after the decision shows; the button enables when it is there.
        let reviewEnabled = NSPredicate(format: "isEnabled == true")
        expectation(for: reviewEnabled, evaluatedWith: app.buttons["subir.review"])
        waitForExpectations(timeout: 10)

        app.buttons["subir.review"].tap()
        let row = element(app, "review.row.1")
        XCTAssertTrue(row.waitForExistence(timeout: 10))
        XCTAssertTrue(row.label.contains("Sin categoría") == false)
        XCTAssertTrue(row.label.contains("Gustos · Desconocido"), "no suggestion: \(row.label)")

        // A duplicate shows its mark and opens nothing.
        let duplicate = element(app, "review.row.5")
        XCTAssertTrue(duplicate.label.contains("Ya cargado"), duplicate.label)
        scrollReviewRowIntoFreeArea(app, duplicate)
        duplicate.tap()
        XCTAssertFalse(element(app, "review.sheet").waitForExistence(timeout: 1))

        scrollReviewRowIntoFreeArea(app, row)
        row.tap()
        XCTAssertTrue(element(app, "review.sheet").waitForExistence(timeout: 5))
        // The sheet is for row 1 (4 oct, -$40.000), not for one of the other transfers to the same person.
        XCTAssertTrue(app.staticTexts["4 oct · -$40.000"].exists, "the sheet opened for another row")
        // The sheet opens half height and its list is lazy: scroll to the Ahorro group.
        let fund = app.buttons["review.category.stub-aho-fondo"]
        var swipes = 0
        while !fund.isHittable && swipes < 5 {
            app.swipeUp()
            swipes += 1
        }
        XCTAssertTrue(fund.isHittable, "the category never became tappable")
        fund.tap()

        XCTAssertTrue(element(app, "review.sheet").waitForNonExistence(timeout: 5))
        // The row changes section (the list is lazy): look for it by its new label.
        let moved = app.descendants(matching: .any).matching(
            NSPredicate(format: "label CONTAINS 'Ahorro · Fondo de emergencia, editada'")
        ).firstMatch
        var looks = 0
        while !moved.exists && looks < 6 { app.swipeUp(); looks += 1 }
        // Row 1 is the only one dated 4 oct with this amount: the edit went to that row.
        XCTAssertTrue(moved.label.hasPrefix("TRANSF A JUAN PEREZ. Gasto de $40.000. 4 oct."), moved.label)
        XCTAssertEqual(app.buttons["review.confirm"].label, "Confirmar (1 cambio)")

        app.buttons["review.confirm"].tap()
        XCTAssertTrue(element(app, "subir.success").waitForExistence(timeout: 10))
        // The stub answers with the number of edits it received.
        XCTAssertTrue(app.staticTexts["1 movimiento importado de Banco de Chile"].exists)
    }

    @MainActor
    func testAnIncomeRowInTheReviewIsShownAsIngresoAndHasNoEditAffordance() throws {
        let app = try launchWithFixture("cartola-ejemplo", "xlsx")
        openSubirTab(app)
        tapFixture(app)
        expectation(for: NSPredicate(format: "isEnabled == true"), evaluatedWith: app.buttons["subir.review"])
        waitForExpectations(timeout: 10)
        app.buttons["subir.review"].tap()

        let income = element(app, "review.row.3")
        XCTAssertTrue(income.waitForExistence(timeout: 10))
        XCTAssertTrue(income.label.contains("Ingreso, no se puede editar"), income.label)
        XCTAssertFalse(income.label.contains("Gustos · Desconocido"), income.label)
        income.tap()
        XCTAssertFalse(element(app, "review.sheet").waitForExistence(timeout: 1), "an income must open no sheet")
        XCTAssertEqual(app.buttons["review.confirm"].label, "Confirmar")
    }

    @MainActor
    func testDiscardingFromTheReviewAsksForConfirmation() throws {
        let app = try launchWithFixture("cartola-ejemplo", "xlsx")
        openSubirTab(app)
        tapFixture(app)
        expectation(for: NSPredicate(format: "isEnabled == true"), evaluatedWith: app.buttons["subir.review"])
        waitForExpectations(timeout: 10)
        app.buttons["subir.review"].tap()
        XCTAssertTrue(app.buttons["review.discard"].waitForExistence(timeout: 10))

        app.buttons["review.discard"].tap()
        XCTAssertTrue(app.alerts.buttons["Seguir con la cartola"].waitForExistence(timeout: 5))
        app.alerts.buttons["Descartar"].tap()

        XCTAssertTrue(app.buttons["subir.chooseFile"].waitForExistence(timeout: 10))
    }

    @MainActor
    func testAtTheLargestTextSizeAReviewRowIsReachableWithOneSwipe() throws {
        let app = try launchWithFixture(
            "cartola-ejemplo", "xlsx",
            ["-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL"]
        )
        openSubirTab(app)
        // Large text can push the tab bar items around; the fixture button is in the content.
        let fixture = app.buttons["subir.fixture"]
        XCTAssertTrue(fixture.waitForExistence(timeout: 10))
        if !fixture.isHittable { app.swipeUp() }
        fixture.tap()
        let review = app.buttons["subir.review"]
        XCTAssertTrue(review.waitForExistence(timeout: 10))
        if !review.isHittable { app.swipeUp() }
        expectation(for: NSPredicate(format: "isEnabled == true"), evaluatedWith: review)
        waitForExpectations(timeout: 10)
        review.tap()

        // The header scrolls with the rows, so one swipe must bring a row into reach.
        let row = element(app, "review.row.0")
        XCTAssertTrue(app.buttons["review.confirm"].waitForExistence(timeout: 10))
        var swipes = 0
        while !row.isHittable && swipes < 1 {
            app.swipeUp()
            swipes += 1
        }
        XCTAssertTrue(row.isHittable, "no review row reachable within one swipe at the largest text size")
    }

    @MainActor
    func testCreatingACategoryFromARowAppliesItAndReportsTheOtherMatchingRows() throws {
        let app = try launchWithFixture("cartola-ejemplo", "xlsx")
        openSubirTab(app)
        tapFixture(app)
        expectation(for: NSPredicate(format: "isEnabled == true"), evaluatedWith: app.buttons["subir.review"])
        waitForExpectations(timeout: 10)
        app.buttons["subir.review"].tap()
        let row = element(app, "review.row.1")
        XCTAssertTrue(row.waitForExistence(timeout: 10))
        row.tap()
        XCTAssertTrue(element(app, "review.sheet").waitForExistence(timeout: 5))

        app.buttons["review.create"].tap()
        let name = app.textFields["category.name"]
        XCTAssertTrue(name.waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["category.save"].isEnabled, "a name and a group are required")
        name.tap()
        // Return closes the keyboard so the group rows below are reachable.
        name.typeWhenFocused("Amigos\n")
        app.buttons["category.bucket.Deseos"].tap()
        // The icon is optional, with the same picker as Categorías (CLA-11).
        let icon = app.buttons["category.icon.paw-print"]
        if !icon.isHittable { app.swipeUp() }
        icon.tap()
        XCTAssertTrue(icon.isSelected)
        // The pattern comes prefilled with the row's description.
        let pattern = app.textFields["category.pattern"]
        if !pattern.exists { app.swipeUp() }
        XCTAssertEqual(pattern.value as? String, "TRANSF A JUAN PEREZ")
        app.buttons["category.save"].tap()

        // The sheet closes; the notice counts the two other transfers the pattern now matches.
        XCTAssertTrue(element(app, "review.info").waitForExistence(timeout: 10))
        XCTAssertEqual(element(app, "review.info").label, "«Amigos» se aplicó a 2 filas más")
        XCTAssertTrue(row.label.contains("Gustos · Amigos"), row.label)
        XCTAssertEqual(app.buttons["review.confirm"].label, "Confirmar (1 cambio)")
    }

    @MainActor
    func testACategoryNameThatExistsShowsAFieldErrorAndKeepsWhatWasTyped() throws {
        let app = try launchWithFixture("cartola-ejemplo", "xlsx")
        openSubirTab(app)
        tapFixture(app)
        expectation(for: NSPredicate(format: "isEnabled == true"), evaluatedWith: app.buttons["subir.review"])
        waitForExpectations(timeout: 10)
        app.buttons["subir.review"].tap()
        let row = element(app, "review.row.1")
        XCTAssertTrue(row.waitForExistence(timeout: 10))
        row.tap()
        app.buttons["review.create"].tap()
        let name = app.textFields["category.name"]
        XCTAssertTrue(name.waitForExistence(timeout: 5))
        name.tap()
        name.typeWhenFocused("Supermercado\n")
        // Names are unique within a bucket (ADR-042), so the clash is in Necesidades.
        app.buttons["category.bucket.Necesidades"].tap()
        app.buttons["category.save"].tap()

        XCTAssertTrue(element(app, "category.error.name").waitForExistence(timeout: 5))
        XCTAssertEqual(element(app, "category.error.name").label, "Ya tienes una categoría con ese nombre")
        XCTAssertEqual(name.value as? String, "Supermercado")
    }

    // MARK: Cartolas subidas

    private func openCartolasSubidas(_ app: XCUIApplication) {
        openSubirTab(app)
        let link = element(app, "subir.cartolasSubidas")
        XCTAssertTrue(link.waitForExistence(timeout: 10))
        link.tap()
        XCTAssertTrue(app.navigationBars["Cartolas subidas"].waitForExistence(timeout: 10))
    }

    @MainActor
    func testTheSuccessScreenOpensTheImportsIncludingAFailedOneWithItsReason() throws {
        let app = try launchWithFixture("cartola-ejemplo", "xlsx")
        openSubirTab(app)
        tapFixture(app)
        app.buttons["subir.uploadAsIs"].tap()
        XCTAssertTrue(element(app, "subir.success").waitForExistence(timeout: 10))

        element(app, "subir.cartolasSubidas").tap()

        let processed = element(app, "cartolas.row.g-3")
        XCTAssertTrue(processed.waitForExistence(timeout: 10))
        XCTAssertTrue(processed.label.hasPrefix("Banco de Chile. "), processed.label)
        XCTAssertTrue(processed.label.contains("Procesada. 37 movimientos"), processed.label)
        let failed = element(app, "cartolas.row.g-2")
        XCTAssertTrue(failed.exists)
        XCTAssertTrue(failed.label.hasPrefix("Banco no identificado. "), failed.label)
        XCTAssertTrue(failed.label.hasSuffix("Fallida. Motivo: No se reconoció el formato del archivo"), failed.label)
        XCTAssertTrue(element(app, "cartolas.row.g-1").exists)
    }

    @MainActor
    func testDeletingAFailedImportAsksFirstThenRemovesItAndSaysSo() {
        let app = launch([savedSession])
        openCartolasSubidas(app)

        element(app, "cartolas.delete.g-2").tap()
        let alert = app.alerts["¿Eliminar esta cartola?"]
        XCTAssertTrue(alert.waitForExistence(timeout: 5))
        XCTAssertTrue(alert.staticTexts["Se eliminará esta cartola fallida de Banco no identificado (2 oct)."].exists)
        alert.buttons["Cancelar"].tap()
        XCTAssertTrue(element(app, "cartolas.row.g-2").exists, "cancelling must keep the import")

        element(app, "cartolas.delete.g-2").tap()
        app.alerts.buttons["Eliminar"].tap()

        XCTAssertTrue(element(app, "cartolas.message").waitForExistence(timeout: 10))
        XCTAssertEqual(element(app, "cartolas.message").label, "Cartola eliminada")
        XCTAssertFalse(element(app, "cartolas.row.g-2").exists)
        XCTAssertTrue(element(app, "cartolas.row.g-3").exists)
    }

    @MainActor
    func testDeletingAProcessedImportNamesItsMovementsInTheConfirmation() {
        let app = launch([savedSession])
        openCartolasSubidas(app)

        element(app, "cartolas.delete.g-3").tap()

        let alert = app.alerts["¿Eliminar esta cartola?"]
        XCTAssertTrue(alert.waitForExistence(timeout: 5))
        XCTAssertTrue(
            alert.staticTexts["Se eliminarán 37 movimientos de Banco de Chile (3 oct). Esta acción no se puede deshacer."].exists
        )
    }

    @MainActor
    func testWithNoImportsLeftTheEmptyStateOffersToUploadAndGoesBack() {
        let app = launch([savedSession])
        openCartolasSubidas(app)

        for id in ["g-3", "g-2", "g-1"] {
            element(app, "cartolas.delete.\(id)").tap()
            app.alerts.buttons["Eliminar"].tap()
            expectation(for: NSPredicate(format: "exists == false"), evaluatedWith: element(app, "cartolas.row.\(id)"))
            waitForExpectations(timeout: 10)
        }

        XCTAssertTrue(element(app, "cartolas.empty").waitForExistence(timeout: 10))
        element(app, "cartolas.upload").tap()
        XCTAssertTrue(app.buttons["subir.chooseFile"].waitForExistence(timeout: 10))
    }

    @MainActor
    func testAtTheLargestTextSizeTheFirstImportAndItsDeleteButtonAreReachable() {
        let app = launch([savedSession, "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL"])
        openSubirTab(app)
        let link = element(app, "subir.cartolasSubidas")
        XCTAssertTrue(link.waitForExistence(timeout: 10))
        var swipes = 0
        while !link.isHittable && swipes < 4 { app.swipeUp(); swipes += 1 }
        link.tap()
        XCTAssertTrue(app.navigationBars["Cartolas subidas"].waitForExistence(timeout: 10))

        let delete = element(app, "cartolas.delete.g-3")
        XCTAssertTrue(delete.waitForExistence(timeout: 10))
        swipes = 0
        while !delete.isHittable && swipes < 3 { app.swipeUp(); swipes += 1 }
        XCTAssertTrue(delete.isHittable, "first import not reachable within 3 swipes at the largest text size")
    }

    // MARK: Categorías y Detalle de categoría

    /// A row of the Categorías accordion: opens its bucket (by API name) first, since only the open one lists its categories.
    private func categoriaRow(_ app: XCUIApplication, _ id: String, in bucket: String) -> XCUIElement {
        element(app, "categorias.group.\(bucket)").tap()
        let row = element(app, "categorias.row.\(id)")
        XCTAssertTrue(row.waitForExistence(timeout: 5), "row \(id) did not appear after opening \(bucket)")
        return row
    }

    private func openCategoriasTab(_ app: XCUIApplication) {
        XCTAssertTrue(app.staticTexts["resumen.month"].waitForExistence(timeout: 10))
        app.tabBars.buttons["Categorías"].tap()
        XCTAssertTrue(app.navigationBars["Categorías"].waitForExistence(timeout: 10))
    }

    /// Scrolls a Form row into view: its rows are built lazily, so a row below the fold does not exist yet.
    @discardableResult
    private func reveal(_ app: XCUIApplication, _ identifier: String, maxSwipes: Int = 8) -> XCUIElement {
        let target = element(app, identifier)
        var swipes = 0
        while !target.isHittable && swipes < maxSwipes {
            app.swipeUp()
            swipes += 1
        }
        return target
    }

    /// The pinned result line of the category detail, once it appears.
    private func detailMessage(_ app: XCUIApplication) -> String {
        let message = element(app, "categoria.announcement")
        XCTAssertTrue(message.waitForExistence(timeout: 10))
        return message.label
    }

    private func replaceText(_ field: XCUIElement, with text: String) {
        field.tap()
        let current = (field.value as? String) ?? ""
        field.typeWhenFocused(String(repeating: XCUIKeyboardKey.delete.rawValue, count: current.count) + text)
    }

    @MainActor
    func testCategoriasListsEveryBucketWithItsCategoriesAndCounts() {
        let app = launch([savedSession])
        openCategoriasTab(app)

        for name in ["Necesidades", "Deseos", "Ahorro"] {
            XCTAssertTrue(element(app, "categorias.group.\(name)").waitForExistence(timeout: 10), name)
        }
        // An accordion: the first bucket starts open and the others show only their header.
        let supermercado = element(app, "categorias.row.stub-nec-super")
        XCTAssertTrue(supermercado.waitForExistence(timeout: 5))
        XCTAssertEqual(supermercado.label, "Supermercado. 2 patrones")
        XCTAssertEqual(element(app, "categorias.group.Necesidades").value as? String, "Abierto")
        XCTAssertEqual(element(app, "categorias.group.Deseos").value as? String, "Cerrado")
        XCTAssertFalse(element(app, "categorias.row.stub-des-rest").exists, "a closed bucket shows no categories")

        // Opening another bucket closes the one that was open.
        let rest = categoriaRow(app, "stub-des-rest", in: "Deseos")
        XCTAssertEqual(rest.label, "Restaurantes. 0 patrones")
        XCTAssertTrue(element(app, "categorias.row.stub-des-desc").label.hasSuffix("Categoría del sistema"))
        XCTAssertEqual(element(app, "categorias.group.Deseos").value as? String, "Abierto")
        XCTAssertFalse(supermercado.exists, "the bucket that was open closes")
        // The bucket shows its official name; the API value "Deseos" never reaches a label.
        XCTAssertGreaterThan(app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", "Gustos")).count, 0)
        XCTAssertEqual(app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", "Deseos")).count, 0)
    }

    @MainActor
    func testCreatingRenamingAndDeletingACategoryEndToEnd() {
        let app = launch([savedSession])
        openCategoriasTab(app)

        // Create, with an icon.
        app.buttons["categorias.new"].tap()
        let name = app.textFields["category.name"]
        XCTAssertTrue(name.waitForExistence(timeout: 5))
        name.tap()
        name.typeWhenFocused("Mascotas\n")
        app.buttons["category.bucket.Deseos"].tap()
        app.buttons["category.icon.paw-print"].tap()
        XCTAssertTrue(app.buttons["category.icon.paw-print"].isSelected)
        app.buttons["category.save"].tap()

        let announcement = element(app, "categorias.announcement")
        XCTAssertTrue(announcement.waitForExistence(timeout: 10))
        XCTAssertEqual(announcement.label, "Categoría «Mascotas» creada")
        XCTAssertFalse(app.textFields["category.name"].exists, "the form closes")
        let row = element(app, "categorias.row.stub-new-1")
        XCTAssertTrue(row.exists)
        XCTAssertEqual(row.label, "Mascotas. 0 patrones")

        // Rename.
        row.tap()
        let field = app.textFields["categoria.name"]
        XCTAssertTrue(field.waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["categoria.save"].isEnabled, "nothing changed yet")
        replaceText(field, with: "Mis mascotas")
        // On a slow runner the button follows the typed text with a delay, so wait for it.
        expectation(for: NSPredicate(format: "isEnabled == true"), evaluatedWith: app.buttons["categoria.save"])
        waitForExpectations(timeout: 5)
        app.buttons["categoria.save"].tap()
        XCTAssertEqual(detailMessage(app), "Categoría guardada")
        XCTAssertTrue(app.navigationBars["Mis mascotas"].waitForExistence(timeout: 5), "the title follows the saved name")

        // Clear the icon: «Sin ícono» is offered even when one is set (#81).
        let noIcon = reveal(app, "categoria.icon.none")
        XCTAssertFalse(noIcon.isSelected)
        noIcon.tap()
        XCTAssertTrue(noIcon.isSelected)
        reveal(app, "categoria.save").tap()
        XCTAssertEqual(detailMessage(app), "Categoría guardada")
        XCTAssertTrue(app.buttons["categoria.icon.none"].isSelected, "the saved category has no icon")
        XCTAssertFalse(app.buttons["categoria.save"].isEnabled, "nothing left to save")

        // Delete: the confirmation names the consequence and cancelling keeps it.
        reveal(app, "categoria.delete").tap()
        let alert = app.alerts["¿Eliminar categoría?"]
        XCTAssertTrue(alert.waitForExistence(timeout: 5))
        XCTAssertTrue(alert.staticTexts["No tiene movimientos. Esta acción no se puede deshacer."].exists)
        alert.buttons["Cancelar"].tap()
        expectation(for: NSPredicate(format: "exists == false"), evaluatedWith: alert)
        waitForExpectations(timeout: 5)

        reveal(app, "categoria.delete").tap()
        let confirmDeletion = app.alerts.buttons["Eliminar"]
        XCTAssertTrue(confirmDeletion.waitForExistence(timeout: 5), "the confirmation shows again")
        confirmDeletion.tap()

        let deleted = element(app, "categorias.announcement")
        // Poll and then assert, so a failure prints the label actually on screen.
        let expected = "Categoría «Mis mascotas» eliminada"
        let deadline = Date().addingTimeInterval(15)
        while Date() < deadline, !(deleted.exists && deleted.label == expected) {
            RunLoop.current.run(until: Date().addingTimeInterval(0.25))
        }
        XCTAssertTrue(deleted.exists, "no announcement on the list after deleting")
        XCTAssertEqual(deleted.label, expected)
        XCTAssertTrue(app.navigationBars["Categorías"].exists, "back on the Categorías list")
        XCTAssertFalse(element(app, "categorias.row.stub-new-1").exists)
    }

    @MainActor
    func testACategoryNameThatExistsInTheBucketShowsAFieldErrorAndTheFormStaysOpen() {
        let app = launch([savedSession])
        openCategoriasTab(app)

        app.buttons["categorias.new"].tap()
        let name = app.textFields["category.name"]
        XCTAssertTrue(name.waitForExistence(timeout: 5))
        name.tap()
        name.typeWhenFocused("restaurantes\n")
        app.buttons["category.bucket.Deseos"].tap()
        app.buttons["category.save"].tap()

        XCTAssertTrue(element(app, "category.error.name").waitForExistence(timeout: 5))
        XCTAssertEqual(element(app, "category.error.name").label, "Ya tienes una categoría con ese nombre")
        XCTAssertEqual(name.value as? String, "restaurantes", "what was typed stays")
        XCTAssertTrue(app.buttons["category.save"].exists)
    }

    @MainActor
    func testChangingTheBucketAsksFirstNamesTheMovementsAndTheSummaryFollows() {
        let app = launch([savedSession])
        openCategoriasTab(app)
        categoriaRow(app, "stub-des-rest", in: "Deseos").tap()
        let save = app.buttons["categoria.save"]
        XCTAssertTrue(save.waitForExistence(timeout: 10))

        app.buttons["categoria.bucket.Necesidades"].tap()
        save.tap()
        let alert = app.alerts["Cambiar de grupo"]
        XCTAssertTrue(alert.waitForExistence(timeout: 5))
        XCTAssertTrue(alert.staticTexts["2 movimientos pasarán de Gustos a Necesidades en todos los meses."].exists)
        alert.buttons["Cancelar"].tap()
        XCTAssertTrue(save.isEnabled, "cancelling keeps the draft")

        save.tap()
        app.alerts.buttons["Confirmar"].tap()
        XCTAssertEqual(element(app, "categoria.announcement").waitForExistence(timeout: 10), true)

        // The Resumen follows: Deseos was $610.400 and Restaurantes held $210.900.
        app.tabBars.buttons["Resumen"].tap()
        let deseos = element(app, "resumen.bucket.Deseos")
        expectation(for: NSPredicate(format: "label CONTAINS %@", "$399.500"), evaluatedWith: deseos)
        waitForExpectations(timeout: 10)
    }

    @MainActor
    func testLeavingTheDetailWithUnsavedChangesAsksFirst() {
        let app = launch([savedSession])
        openCategoriasTab(app)
        categoriaRow(app, "stub-des-rest", in: "Deseos").tap()
        let field = app.textFields["categoria.name"]
        XCTAssertTrue(field.waitForExistence(timeout: 10))
        replaceText(field, with: "Otra")

        app.buttons["categoria.back"].tap()
        let alert = app.alerts["¿Descartar los cambios?"]
        XCTAssertTrue(alert.waitForExistence(timeout: 5))
        alert.buttons["Seguir editando"].tap()
        XCTAssertTrue(field.exists, "still on the detail")

        app.buttons["categoria.back"].tap()
        app.alerts.buttons["Descartar"].tap()
        XCTAssertTrue(element(app, "categorias.row.stub-des-rest").waitForExistence(timeout: 5))
    }

    @MainActor
    func testASystemCategoryShowsItsProtectionAndNothingCanBeEdited() {
        let app = launch([savedSession])
        openCategoriasTab(app)
        element(app, "categorias.row.stub-nec-desc").tap()

        XCTAssertTrue(element(app, "categoria.protected").waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["categoria.save"].isEnabled)
        XCTAssertFalse(reveal(app, "categoria.delete").isEnabled)
    }

    @MainActor
    func testPatternsAreAddedAsContainsAndDeletedAfterConfirming() {
        let app = launch([savedSession])
        openCategoriasTab(app)
        categoriaRow(app, "stub-des-rest", in: "Deseos").tap()
        XCTAssertTrue(reveal(app, "categoria.patterns.empty").waitForExistence(timeout: 10))

        // Only «Contiene» is offered (CLA-14): there is no type picker any more.
        reveal(app, "categoria.pattern.add").tap()
        let text = app.textFields["pattern.text"]
        XCTAssertTrue(text.waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["pattern.type.REGEX"].exists)
        XCTAssertFalse(app.buttons["pattern.type.STARTS_WITH"].exists)
        text.tap()
        text.typeWhenFocused("RESTAURANT")
        app.buttons["pattern.save"].tap()
        XCTAssertEqual(element(app, "categoria.announcement").waitForExistence(timeout: 10), true)
        XCTAssertEqual(detailMessage(app), "Patrón guardado")
        let row = element(app, "categoria.pattern.stub-pat-1")
        XCTAssertTrue(row.exists)
        XCTAssertEqual(row.label, "Contiene: RESTAURANT")

        // Delete asks first, and cancelling keeps it.
        reveal(app, "categoria.pattern.delete.stub-pat-1").tap()
        let alert = app.alerts["¿Eliminar este patrón?"]
        XCTAssertTrue(alert.waitForExistence(timeout: 5))
        alert.buttons["Cancelar"].tap()
        XCTAssertTrue(row.exists)
        reveal(app, "categoria.pattern.delete.stub-pat-1").tap()
        app.alerts.buttons["Eliminar"].tap()
        expectation(for: NSPredicate(format: "exists == false"), evaluatedWith: row)
        waitForExpectations(timeout: 10)
        XCTAssertEqual(detailMessage(app), "Patrón eliminado")
    }

    @MainActor
    func testAGroupHeaderOfTheBucketDetailOpensItsCategoryAndGoingBackKeepsTheMonth() {
        let app = launch([savedSession])
        openDeseos(app)

        element(app, "detalle.group.stub-des-rest").tap()

        let name = app.textFields["categoria.name"]
        XCTAssertTrue(name.waitForExistence(timeout: 10))
        XCTAssertEqual(name.value as? String, "Restaurantes")
        app.navigationBars.buttons.firstMatch.tap()
        XCTAssertTrue(element(app, "detalle.header").waitForExistence(timeout: 10))
        XCTAssertEqual(app.staticTexts["detalle.month"].label, "Septiembre de 2026")
    }

    @MainActor
    func testRenamingFromABucketDetailUpdatesItsGroupHeader() {
        let app = launch([savedSession])
        openDeseos(app)
        element(app, "detalle.group.stub-des-rest").tap()
        let name = app.textFields["categoria.name"]
        XCTAssertTrue(name.waitForExistence(timeout: 10))
        replaceText(name, with: "Comidas")
        app.buttons["categoria.save"].tap()
        XCTAssertEqual(element(app, "categoria.announcement").waitForExistence(timeout: 10), true)

        app.navigationBars.buttons.firstMatch.tap()

        let header = element(app, "detalle.group.stub-des-rest")
        expectation(for: NSPredicate(format: "label BEGINSWITH %@", "Comidas."), evaluatedWith: header)
        waitForExpectations(timeout: 10)
    }

    @MainActor
    func testAtTheLargestTextSizeTheFirstCategoryAndItsDetailAreReachable() {
        let app = launch([savedSession, "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL"])
        openCategoriasTab(app)

        let first = element(app, "categorias.row.stub-nec-super")
        XCTAssertTrue(first.waitForExistence(timeout: 10))
        var swipes = 0
        while !first.isHittable && swipes < 3 { app.swipeUp(); swipes += 1 }
        XCTAssertTrue(first.isHittable, "first category not reachable within 3 swipes at the largest text size")

        let name = app.textFields["categoria.name"]
        XCTAssertTrue(first.tapUntilExists(name))
        XCTAssertTrue(name.isHittable)
        // The first pattern and the delete button are reachable by scrolling.
        let pattern = element(app, "categoria.pattern.stub-p-lider")
        swipes = 0
        while !pattern.isHittable && swipes < 8 { app.swipeUp(); swipes += 1 }
        XCTAssertTrue(pattern.isHittable, "first pattern not reachable at the largest text size")
        let delete = element(app, "categoria.delete")
        swipes = 0
        while !delete.isHittable && swipes < 8 { app.swipeUp(); swipes += 1 }
        XCTAssertTrue(delete.isHittable, "delete button not reachable at the largest text size")
    }
}

extension XCUIElement {
    /// Taps until `target` appears. On the slow CI runner a tap on a list row that has just
    /// been laid out can be dropped, leaving the list on screen; tapping again is what a person
    /// would do. Gives up after `attempts` taps.
    func tapUntilExists(_ target: XCUIElement, attempts: Int = 3, timeout: TimeInterval = 10) -> Bool {
        for _ in 0..<attempts {
            if target.exists { return true }
            if isHittable { tap() }
            if target.waitForExistence(timeout: timeout) { return true }
        }
        return target.exists
    }

    /// Types only once the field really has keyboard focus. On the slow CI runner a
    /// `typeText` right after `tap()` can run before the keyboard attaches and fail with
    /// "Neither element nor any descendant has keyboard focus".
    func typeWhenFocused(_ text: String, file: StaticString = #filePath, line: UInt = #line) {
        for _ in 0..<3 {
            if (value(forKey: "hasKeyboardFocus") as? Bool) == true { break }
            tap()
            let deadline = Date().addingTimeInterval(3)
            while Date() < deadline, (value(forKey: "hasKeyboardFocus") as? Bool) != true {
                RunLoop.current.run(until: Date().addingTimeInterval(0.1))
            }
        }
        XCTAssertEqual(value(forKey: "hasKeyboardFocus") as? Bool, true,
                       "the field never got keyboard focus", file: file, line: line)
        typeText(text)
    }
}
