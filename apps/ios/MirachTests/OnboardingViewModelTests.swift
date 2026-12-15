import Foundation
import Testing
@testable import Mirach

@MainActor
struct OnboardingViewModelTests {
    private func makeRig() -> (viewModel: OnboardingViewModel, api: FakeMirachAPI) {
        let api = FakeMirachAPI()
        return (OnboardingViewModel(api: api), api)
    }

    // MARK: income (S1)

    @Test func theIncomeFieldKeepsDigitsAndShowsThousands() {
        let (viewModel, _) = makeRig()

        viewModel.setIncomeText("1200000")
        #expect(viewModel.incomeText == "1.200.000")
        #expect(viewModel.income == 1_200_000)

        viewModel.setIncomeText("$ 0850.000 pesos")
        #expect(viewModel.incomeText == "850.000")

        viewModel.setIncomeText("12345678901234567890")
        #expect(viewModel.income == 123_456_789_012, "capped at twelve digits")

        viewModel.setIncomeText("")
        #expect(viewModel.incomeText == "")
        #expect(viewModel.income == nil)
    }

    @Test func continuingNeedsAPositiveAmount() {
        let (viewModel, _) = makeRig()
        #expect(viewModel.canContinueWithIncome == false)
        viewModel.continueWithIncome()
        #expect(viewModel.step == .ingreso)

        viewModel.setIncomeText("000")
        #expect(viewModel.canContinueWithIncome == false)

        viewModel.setIncomeText("950000")
        #expect(viewModel.canContinueWithIncome)
        viewModel.continueWithIncome()
        #expect(viewModel.step == .perfil)
    }

    // MARK: profile (S2)

    @Test func theIncomeAndTheProfileGoInOneRequest() async {
        let (viewModel, api) = makeRig()
        viewModel.setIncomeText("1200000")
        viewModel.continueWithIncome()
        await viewModel.loadProfile()
        #expect(viewModel.selection == .p50_30_20, "the stored profile is preselected")

        viewModel.select(.p65_20_15)
        await viewModel.saveAndContinue()

        #expect(api.guardarConIngresoCalls == [.init(perfil: .p65_20_15, ingresoDeclarado: 1_200_000)])
        #expect(api.guardarPerfilPresupuestoCalls.isEmpty)
        #expect(viewModel.step == .cartola)
    }

    @Test func anIncomeIsSentEvenWhenTheProfileDidNotChange() async {
        let (viewModel, api) = makeRig()
        viewModel.setIncomeText("700000")
        viewModel.continueWithIncome()
        await viewModel.loadProfile()

        await viewModel.saveAndContinue()

        #expect(api.guardarConIngresoCalls == [.init(perfil: .p50_30_20, ingresoDeclarado: 700_000)])
        #expect(viewModel.step == .cartola)
    }

    @Test func skippingTheIncomeDeclaresNothingWhateverWasTyped() async {
        let (viewModel, api) = makeRig()
        viewModel.setIncomeText("1200000")
        viewModel.skipIncome()
        #expect(viewModel.step == .perfil)
        #expect(viewModel.incomeText == "")
        await viewModel.loadProfile()

        viewModel.select(.p80_10_10)
        await viewModel.saveAndContinue()

        #expect(api.guardarPerfilPresupuestoCalls == [.p80_10_10])
        #expect(api.guardarConIngresoCalls.isEmpty)
        #expect(viewModel.step == .cartola)
    }

    @Test func skippingTheIncomeAndKeepingTheStoredProfileSendsNothing() async {
        let (viewModel, api) = makeRig()
        viewModel.skipIncome()
        await viewModel.loadProfile()

        await viewModel.saveAndContinue()

        #expect(api.guardarPerfilPresupuestoCalls.isEmpty)
        #expect(api.guardarConIngresoCalls.isEmpty)
        #expect(viewModel.step == .cartola)
    }

    @Test func aFailedReadingKeepsTheRecommendedProfileAndTheSaveSendsIt() async {
        let (viewModel, api) = makeRig()
        api.setPerfilPresupuestoResults([.failure(URLError(.timedOut))])
        viewModel.skipIncome()
        await viewModel.loadProfile()
        #expect(viewModel.selection == .p50_30_20)

        await viewModel.saveAndContinue()

        #expect(api.guardarPerfilPresupuestoCalls == [.p50_30_20], "unknown stored profile: always sent")
        #expect(viewModel.step == .cartola)
    }

    @Test func aStoredCustomProfileAsksForACard() async {
        let (viewModel, api) = makeRig()
        api.setPerfilPresupuestoResults([.success(.personalizado)])
        viewModel.skipIncome()
        await viewModel.loadProfile()

        #expect(viewModel.selection == nil)
        #expect(viewModel.canContinueWithProfile == false)
        await viewModel.saveAndContinue()
        #expect(viewModel.step == .perfil)
    }

    @Test func aFailedSaveStaysOnTheStepWithAMessageAndCanBeRetried() async {
        let (viewModel, api) = makeRig()
        viewModel.setIncomeText("1200000")
        viewModel.continueWithIncome()
        await viewModel.loadProfile()
        api.setGuardarPerfilPresupuestoResults([
            .failure(URLError(.notConnectedToInternet)), .failure(APIError.badStatus(500)),
            .success(.predefinido(.p50_30_20)),
        ])

        await viewModel.saveAndContinue()
        #expect(viewModel.step == .perfil)
        #expect(viewModel.saveFailureMessage == "Problema de conexión. Revisa tu conexión e inténtalo de nuevo.")

        await viewModel.saveAndContinue()
        #expect(viewModel.saveFailureMessage == "No pudimos guardar tus datos. Inténtalo de nuevo.")

        viewModel.select(.p50_30_20)
        #expect(viewModel.saveFailureMessage == nil, "picking a card clears the message")
        await viewModel.saveAndContinue()
        #expect(viewModel.step == .cartola)
        #expect(api.guardarConIngresoCalls.count == 3)
    }

    @Test func anExpiredSessionShowsNoMessage() async {
        let (viewModel, api) = makeRig()
        viewModel.setIncomeText("1200000")
        viewModel.continueWithIncome()
        api.setGuardarPerfilPresupuestoResults([.failure(APIError.sessionExpired)])

        await viewModel.saveAndContinue()

        #expect(viewModel.saveFailureMessage == nil)
        #expect(viewModel.step == .perfil)
    }

    // MARK: flow (S3)

    @Test func backReturnsOneStepAndKeepsWhatWasTyped() async {
        let (viewModel, _) = makeRig()
        #expect(viewModel.canGoBack == false)
        viewModel.setIncomeText("1200000")
        viewModel.continueWithIncome()

        #expect(viewModel.canGoBack)
        viewModel.back()

        #expect(viewModel.step == .ingreso)
        #expect(viewModel.incomeText == "1.200.000")
        viewModel.back()
        #expect(viewModel.step == .ingreso)
    }

    @Test func theProgressNamesTheStep() {
        #expect(OnboardingViewModel.Copy.progress(.ingreso) == "Paso 1 de 3")
        #expect(OnboardingViewModel.Copy.progress(.cartola) == "Paso 3 de 3")
        #expect(OnboardingViewModel.Copy.incomeSkip == "Prefiero que lo calcule la app")
    }

    // MARK: onboarding_paso (S3)

    @Test func eachStepShownSendsOnboardingPasoIncludingAfterGoingBack() async {
        let (viewModel, api) = makeRig()

        viewModel.begin()
        viewModel.begin()
        viewModel.setIncomeText("1200000")
        viewModel.continueWithIncome()
        viewModel.back()
        viewModel.skipIncome()
        await viewModel.saveAndContinue()
        await api.waitForEvents(5)

        // Each send runs in its own task, so arrival order is not guaranteed (S5: no queue);
        // compare how many times each step was shown instead.
        let shown = api.eventosSent.compactMap { evento -> OnboardingViewModel.Step? in
            if case .onboardingPaso(let step) = evento { return step }
            return nil
        }
        #expect(api.eventosSent.count == 5)
        #expect(shown.filter { $0 == .ingreso }.count == 2)
        #expect(shown.filter { $0 == .perfil }.count == 2)
        #expect(shown.filter { $0 == .cartola }.count == 1)
    }

    @Test func aFailedSendDoesNotChangeTheStep() async {
        let (viewModel, api) = makeRig()
        api.setTeSirvioResult(.failure(URLError(.notConnectedToInternet)))

        viewModel.begin()
        viewModel.setIncomeText("1200000")
        viewModel.continueWithIncome()
        await api.waitForEvents(2)

        #expect(viewModel.step == .perfil)
        #expect(viewModel.saveState == .idle)
    }
}
