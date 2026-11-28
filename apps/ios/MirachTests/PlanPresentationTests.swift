import Foundation
import Testing
@testable import Mirach

/// The words of the plan section of "Perfil" (PLA-04, PLA-09).
struct PlanPresentationTests {
    private let santiago = TimeZone(identifier: "America/Santiago")!

    private func date(_ text: String) -> Date {
        try! Date.ISO8601FormatStyle().parse(text)
    }

    private func plan(
        esPlus: Bool = true, origen: PlanCuenta.Origen? = nil, venceEn: Date? = nil, renueva: Bool = false,
        tienda: PlanCuenta.Tienda? = nil, prueba: PlanCuenta.Prueba? = nil
    ) -> PlanCuenta {
        PlanCuenta(
            esPlus: esPlus, origen: origen, venceEn: venceEn, renueva: renueva, producto: nil, tienda: tienda,
            prueba: prueba, fundador: nil
        )
    }

    private func estado(_ plan: PlanCuenta) -> PlanEstado {
        PlanEstado(plan, timeZone: santiago)
    }

    @Test func theFreePlanHasNoDetail() {
        #expect(estado(plan(esPlus: false)) == PlanEstado(titulo: "Plan gratis", detalle: nil))
    }

    @Test func theFreePlanAfterTheTrialSaysNothingWasLost() {
        let ended = PlanCuenta.Prueba(venceEn: date("2026-12-01T00:00:00Z"), vigente: false, avisoDiasRestantes: nil)

        #expect(estado(plan(esPlus: false, prueba: ended)) == PlanEstado(
            titulo: "Plan gratis",
            detalle: "Tu prueba Plus terminó. Tus datos siguen guardados."
        ))
    }

    @Test func plusDuringTheLaunchIsFree() {
        #expect(estado(plan(origen: .lanzamiento)) == PlanEstado(
            titulo: "Mirach Plus", detalle: "Plus gratis durante el lanzamiento."
        ))
    }

    @Test func theTrialShowsItsLastDay() {
        #expect(estado(plan(origen: .prueba, venceEn: date("2026-12-15T15:00:00Z"))) == PlanEstado(
            titulo: "Mirach Plus", detalle: "Prueba gratis hasta el 15 dic 2026."
        ))
    }

    @Test func aSubscriptionThatRenewsShowsTheDateAndHowToCancelInItsStore() {
        let renewal = date("2027-01-15T15:00:00Z")

        #expect(estado(plan(origen: .suscripcion, venceEn: renewal, renueva: true, tienda: .appStore)) == PlanEstado(
            titulo: "Mirach Plus",
            detalle: "Se renueva el 15 ene 2027. Puedes cancelar en Ajustes de tu iPhone, en Suscripciones."
        ))
        #expect(estado(plan(origen: .suscripcion, venceEn: renewal, renueva: true, tienda: .playStore)) == PlanEstado(
            titulo: "Mirach Plus",
            detalle: "Se renueva el 15 ene 2027. Puedes cancelar en Google Play, en Suscripciones."
        ))
    }

    @Test func aCancelledSubscriptionShowsItsLastDay() {
        #expect(estado(plan(origen: .suscripcion, venceEn: date("2027-01-15T15:00:00Z"), tienda: .appStore)) == PlanEstado(
            titulo: "Mirach Plus", detalle: "Termina el 15 ene 2027 y no se renovará."
        ))
    }

    @Test func lifetimePlusSaysSo() {
        for origen in [PlanCuenta.Origen.fundador, .testerVitalicio] {
            #expect(estado(plan(origen: origen)) == PlanEstado(titulo: "Mirach Plus", detalle: "Plus de por vida."))
        }
    }

    @Test func theDateIsReadInThePersonsTimeZone() {
        // 02:00 UTC on the 16th is still the 15th in Santiago.
        #expect(estado(plan(origen: .prueba, venceEn: date("2026-12-16T02:00:00Z"))).detalle
            == "Prueba gratis hasta el 15 dic 2026.")
    }

    @Test func plusWithoutAKnownOriginOrDateHasNoDetail() {
        #expect(estado(plan()) == PlanEstado(titulo: "Mirach Plus", detalle: nil))
        #expect(estado(plan(origen: .prueba)) == PlanEstado(titulo: "Mirach Plus", detalle: nil))
    }
}

/// The plan in the "Perfil" view model: asked alongside the user, never blocks the screen.
@MainActor
struct PerfilPlanTests {
    private func makeViewModel(_ api: FakeMirachAPI) async -> PerfilViewModel {
        let session = SessionController(
            api: api,
            store: InMemorySessionStore(session: Session(
                token: "tok", userId: "u-1", expiresAt: Date(timeIntervalSince1970: 1_800_000_000)
            ))
        )
        await session.start()
        return PerfilViewModel(api: api, session: session)
    }

    @Test func loadsThePlanWithTheScreen() async {
        let api = FakeMirachAPI()
        let viewModel = await makeViewModel(api)
        #expect(viewModel.plan == nil)

        await viewModel.load()

        #expect(viewModel.plan == FakeMirachAPI.planLanzamiento)
        #expect(api.planCalls == 1)
    }

    @Test func aFailedPlanHidesTheSectionAndKeepsTheScreen() async {
        let api = FakeMirachAPI()
        api.setPlanResults([.failure(APIError.badStatus(503))])
        let viewModel = await makeViewModel(api)

        await viewModel.load()

        #expect(viewModel.plan == nil)
        #expect(viewModel.loadState == .loaded)
    }

    @Test func aFailedRefreshKeepsThePlanOnScreen() async {
        let api = FakeMirachAPI()
        api.setPlanResults([.success(FakeMirachAPI.planLanzamiento), .failure(URLError(.notConnectedToInternet))])
        let viewModel = await makeViewModel(api)

        await viewModel.load()
        await viewModel.load()

        #expect(viewModel.plan == FakeMirachAPI.planLanzamiento)
    }
}

/// PLA-09: "Tu prueba Plus termina en 3 días" on the home screen.
@MainActor
struct AvisoFinDePruebaTests {
    private func trial(aviso: Int?, vigente: Bool = true, origen: PlanCuenta.Origen? = .prueba) -> PlanCuenta {
        PlanCuenta(
            esPlus: vigente, origen: origen, venceEn: nil, renueva: false, producto: nil, tienda: nil,
            prueba: .init(venceEn: Date(timeIntervalSince1970: 1_800_000_000), vigente: vigente, avisoDiasRestantes: aviso),
            fundador: nil
        )
    }

    @Test func saysHowManyDaysAreLeft() {
        #expect(PlanEstado.avisoFinDePrueba(trial(aviso: 3)) == "Tu prueba Plus termina en 3 días")
        #expect(PlanEstado.avisoFinDePrueba(trial(aviso: 1)) == "Tu prueba Plus termina en 1 día")
    }

    @Test func saysNothingOutsideTheNoticePeriodOrWithoutATrial() {
        #expect(PlanEstado.avisoFinDePrueba(trial(aviso: nil)) == nil)
        #expect(PlanEstado.avisoFinDePrueba(FakeMirachAPI.planLanzamiento) == nil)
    }

    @Test func theSummaryLoadsTheNoticeWithTheMonth() async {
        let api = FakeMirachAPI(resumenResult: .success(SampleData.mes("2026-09")))
        api.setPlanResults([.success(trial(aviso: 2))])
        let viewModel = ResumenViewModel(api: api)
        #expect(viewModel.avisoFinDePrueba == nil)

        await viewModel.load()

        #expect(viewModel.avisoFinDePrueba == "Tu prueba Plus termina en 2 días")
    }

    @Test func aFailedPlanShowsNoNoticeAndKeepsTheSummary() async {
        let api = FakeMirachAPI(resumenResult: .success(SampleData.mes("2026-09")))
        api.setPlanResults([.failure(APIError.badStatus(503))])
        let viewModel = ResumenViewModel(api: api)

        await viewModel.load()

        #expect(viewModel.avisoFinDePrueba == nil)
        #expect(viewModel.state == .loaded(SampleData.mes("2026-09")))
    }

    @Test func aRefreshUpdatesTheNotice() async {
        let api = FakeMirachAPI(resumenResult: .success(SampleData.mes("2026-09")))
        api.setPlanResults([.success(trial(aviso: 1)), .success(trial(aviso: nil, vigente: false, origen: nil))])
        let viewModel = ResumenViewModel(api: api)

        await viewModel.load()
        #expect(viewModel.avisoFinDePrueba == "Tu prueba Plus termina en 1 día")
        await viewModel.refresh()

        #expect(viewModel.avisoFinDePrueba == nil)
    }
}
