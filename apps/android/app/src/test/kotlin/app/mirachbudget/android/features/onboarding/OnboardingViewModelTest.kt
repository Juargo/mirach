package app.mirachbudget.android.features.onboarding

import androidx.compose.ui.text.AnnotatedString
import app.mirachbudget.android.core.networking.ApiException
import app.mirachbudget.android.core.networking.PerfilPredefinido
import app.mirachbudget.android.core.networking.ProductEvent
import app.mirachbudget.android.core.networking.SessionExpiredException
import app.mirachbudget.android.features.onboarding.OnboardingViewModel.Failure
import app.mirachbudget.android.features.onboarding.OnboardingViewModel.SaveState
import app.mirachbudget.android.features.onboarding.OnboardingViewModel.Step
import app.mirachbudget.android.testing.FakeMirachApi
import java.io.IOException
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class OnboardingViewModelTest {
    private val api = FakeMirachApi().apply {
        onPerfilPresupuesto = { PerfilPredefinido.P50_30_20 }
        onCambiarPerfilPresupuesto = { it }
    }
    private val viewModel = OnboardingViewModel(api)
    private val state get() = viewModel.state.value

    // --- income (S1)

    @Test
    fun theIncomeFieldKeepsDigitsAndShowsThousands() {
        viewModel.setIncome("1200000")
        assertEquals("1200000", state.incomeDigits)
        assertEquals(1_200_000L, state.income)
        assertEquals("1.200.000", PesoInput.display(state.incomeDigits))

        viewModel.setIncome("$ 0850.000 pesos")
        assertEquals("850.000", PesoInput.display(state.incomeDigits))

        viewModel.setIncome("12345678901234567890")
        assertEquals(123_456_789_012L, state.income)

        viewModel.setIncome("")
        assertNull(state.income)
        assertEquals("", PesoInput.display(""))
    }

    @Test
    fun theCursorIsMappedAcrossTheSeparators() {
        val shown = PesoInput.thousands.filter(AnnotatedString("1200000"))
        assertEquals("1.200.000", shown.text.text)
        val map = shown.offsetMapping
        assertEquals(listOf(0, 2, 3, 4, 6, 7, 8, 9), (0..7).map(map::originalToTransformed))
        assertEquals(listOf(0, 0, 1, 2, 3, 3, 4, 5, 6, 7), (0..9).map(map::transformedToOriginal))
    }

    @Test
    fun continuingNeedsAPositiveAmount() {
        assertFalse(state.canContinueWithIncome)
        viewModel.continueWithIncome()
        assertEquals(Step.Ingreso, state.step)

        viewModel.setIncome("000")
        assertFalse(state.canContinueWithIncome)

        viewModel.setIncome("950000")
        viewModel.continueWithIncome()
        assertEquals(Step.Perfil, state.step)
    }

    // --- onboarding_paso (S3, S5)

    private fun stepsSent() = api.events.filterIsInstance<ProductEvent.OnboardingStepShown>().map { it.step }

    @Test
    fun everyStepShownSendsItsEventIncludingTheFirstAndAfterBack() = runTest {
        viewModel.stepShown()
        viewModel.setIncome("900000")
        viewModel.continueWithIncome()
        viewModel.stepShown()
        viewModel.back()
        viewModel.stepShown()
        viewModel.continueWithIncome()
        viewModel.stepShown()
        viewModel.loadProfile()
        viewModel.saveAndContinue()
        viewModel.stepShown()

        assertEquals(
            listOf(
                ProductEvent.OnboardingStepShown.Step.Ingreso,
                ProductEvent.OnboardingStepShown.Step.Perfil,
                ProductEvent.OnboardingStepShown.Step.Ingreso,
                ProductEvent.OnboardingStepShown.Step.Perfil,
                ProductEvent.OnboardingStepShown.Step.Cartola,
            ),
            stepsSent(),
        )
    }

    @Test
    fun theSameStepShownAgainSendsNothingMore() = runTest {
        viewModel.stepShown()
        viewModel.stepShown()

        assertEquals(listOf(ProductEvent.OnboardingStepShown.Step.Ingreso), stepsSent())
    }

    @Test
    fun aFailedSendNeverChangesTheStep() = runTest {
        api.onSendEvent = { throw IOException("offline") }
        viewModel.setIncome("900000")
        viewModel.continueWithIncome()

        viewModel.stepShown()

        assertEquals(Step.Perfil, state.step)
        assertEquals(SaveState.Idle, state.save)
    }

    // --- profile (S2)

    @Test
    fun theIncomeAndTheProfileGoInOneRequest() = runTest {
        viewModel.setIncome("1200000")
        viewModel.continueWithIncome()
        viewModel.loadProfile()
        assertEquals(PerfilPredefinido.P50_30_20, state.selected)

        viewModel.select(PerfilPredefinido.P65_20_15)
        viewModel.saveAndContinue()

        assertEquals(listOf(PerfilPredefinido.P65_20_15 to 1_200_000L), api.cambiarConIngresoCalls)
        assertTrue(api.cambiarPerfilPresupuestoCalls.isEmpty())
        assertEquals(Step.Cartola, state.step)
    }

    @Test
    fun anIncomeIsSentEvenWhenTheProfileDidNotChange() = runTest {
        viewModel.setIncome("700000")
        viewModel.continueWithIncome()
        viewModel.loadProfile()

        viewModel.saveAndContinue()

        assertEquals(listOf(PerfilPredefinido.P50_30_20 to 700_000L), api.cambiarConIngresoCalls)
        assertEquals(Step.Cartola, state.step)
    }

    @Test
    fun skippingTheIncomeDeclaresNothingWhateverWasTyped() = runTest {
        viewModel.setIncome("1200000")
        viewModel.skipIncome()
        assertEquals(Step.Perfil, state.step)
        assertEquals("", state.incomeDigits)
        viewModel.loadProfile()

        viewModel.select(PerfilPredefinido.P80_10_10)
        viewModel.saveAndContinue()

        assertEquals(listOf(PerfilPredefinido.P80_10_10), api.cambiarPerfilPresupuestoCalls)
        assertTrue(api.cambiarConIngresoCalls.isEmpty())
        assertEquals(Step.Cartola, state.step)
    }

    @Test
    fun skippingTheIncomeAndKeepingTheStoredProfileSendsNothing() = runTest {
        viewModel.skipIncome()
        viewModel.loadProfile()

        viewModel.saveAndContinue()

        assertTrue(api.cambiarPerfilPresupuestoCalls.isEmpty())
        assertTrue(api.cambiarConIngresoCalls.isEmpty())
        assertEquals(Step.Cartola, state.step)
    }

    @Test
    fun aFailedReadingKeepsTheRecommendedProfileAndTheSaveSendsIt() = runTest {
        api.onPerfilPresupuesto = { throw IOException("offline") }
        viewModel.skipIncome()
        viewModel.loadProfile()
        assertEquals(PerfilPredefinido.P50_30_20, state.selected)

        viewModel.saveAndContinue()

        assertEquals(listOf(PerfilPredefinido.P50_30_20), api.cambiarPerfilPresupuestoCalls)
        assertEquals(Step.Cartola, state.step)
    }

    @Test
    fun aStoredCustomProfileAsksForACard() = runTest {
        api.onPerfilPresupuesto = { null }
        viewModel.skipIncome()
        viewModel.loadProfile()

        assertNull(state.selected)
        assertFalse(state.canContinueWithProfile)
        viewModel.saveAndContinue()
        assertEquals(Step.Perfil, state.step)
    }

    @Test
    fun aFailedSaveStaysOnTheStepWithAMessageAndCanBeRetried() = runTest {
        viewModel.setIncome("1200000")
        viewModel.continueWithIncome()
        viewModel.loadProfile()

        api.onCambiarPerfilPresupuesto = { throw IOException("offline") }
        viewModel.saveAndContinue()
        assertEquals(Step.Perfil, state.step)
        assertEquals(SaveState.Failed(Failure.Connection), state.save)
        assertEquals("Problema de conexión. Revisa tu conexión e inténtalo de nuevo.", OnboardingMessages.save(Failure.Connection))

        api.onCambiarPerfilPresupuesto = { throw ApiException(500) }
        viewModel.saveAndContinue()
        assertEquals(SaveState.Failed(Failure.Server), state.save)
        assertEquals("No pudimos guardar tus datos. Inténtalo de nuevo.", OnboardingMessages.save(Failure.Server))

        viewModel.select(PerfilPredefinido.P50_30_20)
        assertEquals(SaveState.Idle, state.save)
        api.onCambiarPerfilPresupuesto = { it }
        viewModel.saveAndContinue()
        assertEquals(Step.Cartola, state.step)
        assertEquals(3, api.cambiarConIngresoCalls.size)
    }

    @Test
    fun anExpiredSessionShowsNoMessage() = runTest {
        viewModel.setIncome("1200000")
        viewModel.continueWithIncome()
        api.onCambiarPerfilPresupuesto = { throw SessionExpiredException() }

        viewModel.saveAndContinue()

        assertEquals(SaveState.Idle, state.save)
        assertEquals(Step.Perfil, state.step)
    }

    // --- flow (S3)

    @Test
    fun backReturnsOneStepAndKeepsWhatWasTyped() {
        assertFalse(state.canGoBack)
        viewModel.setIncome("1200000")
        viewModel.continueWithIncome()

        assertTrue(state.canGoBack)
        viewModel.back()

        assertEquals(Step.Ingreso, state.step)
        assertEquals("1200000", state.incomeDigits)
        viewModel.back()
        assertEquals(Step.Ingreso, state.step)
    }

    @Test
    fun theCopyMatchesTheIPhoneApp() {
        assertEquals("Paso 1 de 3", OnboardingMessages.progress(Step.Ingreso))
        assertEquals("Paso 3 de 3", OnboardingMessages.progress(Step.Cartola))
        assertEquals("Prefiero que lo calcule la app", OnboardingMessages.INCOME_SKIP)
    }
}
