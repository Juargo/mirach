package app.mirachbudget.android.features.onboarding

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import app.mirachbudget.android.core.design.FieldError
import app.mirachbudget.android.core.design.MirachPrimaryButton
import app.mirachbudget.android.core.design.MirachSecondaryButton
import app.mirachbudget.android.core.design.MirachSpacing
import app.mirachbudget.android.core.design.MirachTextStyles
import app.mirachbudget.android.core.design.MirachTheme
import app.mirachbudget.android.core.design.ScreenBar
import app.mirachbudget.android.core.networking.MirachApi
import app.mirachbudget.android.features.onboarding.OnboardingViewModel.SaveState
import app.mirachbudget.android.features.onboarding.OnboardingViewModel.Step
import app.mirachbudget.android.features.perfil.PERFIL_CARDS
import app.mirachbudget.android.features.perfil.ProfileCard
import kotlinx.coroutines.launch

/**
 * The first-use onboarding: income, profile and the invitation to upload the first statement. Shown
 * instead of the tabs until the person leaves the last step; [onFinish] says whether they chose to
 * upload a statement now.
 */
@Composable
fun OnboardingRoute(api: MirachApi, userId: String, onFinish: (uploadStatement: Boolean) -> Unit, modifier: Modifier = Modifier) {
    val viewModel = viewModel<OnboardingViewModel>(
        key = "onboarding-$userId",
        factory = viewModelFactory { initializer { OnboardingViewModel(api) } },
    )
    val state by viewModel.state.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()
    // Read once, early: the profile step opens with the stored profile already selected.
    LaunchedEffect(viewModel) { viewModel.loadProfile() }
    // Each step shown is reported (also after going back); a rotation does not repeat it.
    LaunchedEffect(viewModel, state.step) { viewModel.stepShown() }
    BackHandler(enabled = state.canGoBack, onBack = viewModel::back)

    Scaffold(
        modifier = modifier.imePadding(),
        containerColor = MirachTheme.colors.base.background,
        topBar = {
            ScreenBar(
                title = OnboardingMessages.progress(state.step),
                onBack = if (state.step != Step.Ingreso) viewModel::back else null,
            )
        },
    ) { padding ->
        Column(Modifier.padding(padding).fillMaxSize()) {
            Column(
                Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = MirachSpacing.l, vertical = MirachSpacing.m),
                verticalArrangement = Arrangement.spacedBy(MirachSpacing.l),
            ) {
                when (state.step) {
                    Step.Ingreso -> {
                        Heading(OnboardingMessages.INCOME_TITLE, OnboardingMessages.INCOME_TEXT)
                        IncomeField(state.incomeDigits, viewModel::setIncome)
                    }
                    Step.Perfil -> {
                        Heading(OnboardingMessages.PROFILE_TITLE, OnboardingMessages.PROFILE_TEXT)
                        Column(Modifier.selectableGroup(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            PERFIL_CARDS.forEach { card ->
                                ProfileCard(card, selected = state.selected == card.perfil, onSelect = { viewModel.select(card.perfil) })
                            }
                        }
                    }
                    Step.Cartola -> Heading(OnboardingMessages.STATEMENT_TITLE, OnboardingMessages.STATEMENT_TEXT)
                }
            }
            Column(
                Modifier.fillMaxWidth().padding(horizontal = MirachSpacing.l, vertical = MirachSpacing.m),
                verticalArrangement = Arrangement.spacedBy(MirachSpacing.s),
            ) {
                when (state.step) {
                    Step.Ingreso -> {
                        MirachPrimaryButton(
                            OnboardingMessages.NEXT,
                            onClick = viewModel::continueWithIncome,
                            enabled = state.canContinueWithIncome,
                            modifier = Modifier.testTag("onboarding.income.continue"),
                        )
                        MirachSecondaryButton(
                            OnboardingMessages.INCOME_SKIP,
                            onClick = viewModel::skipIncome,
                            modifier = Modifier.testTag("onboarding.income.skip"),
                        )
                    }
                    Step.Perfil -> {
                        (state.save as? SaveState.Failed)?.let { FieldError(OnboardingMessages.save(it.failure)) }
                        MirachPrimaryButton(
                            OnboardingMessages.NEXT,
                            onClick = { scope.launch { viewModel.saveAndContinue() } },
                            enabled = state.canContinueWithProfile,
                            busy = state.save == SaveState.Saving,
                            modifier = Modifier.testTag("onboarding.profile.continue"),
                        )
                    }
                    Step.Cartola -> {
                        MirachPrimaryButton(
                            OnboardingMessages.STATEMENT_UPLOAD,
                            onClick = { onFinish(true) },
                            modifier = Modifier.testTag("onboarding.statement.upload"),
                        )
                        MirachSecondaryButton(
                            OnboardingMessages.STATEMENT_LATER,
                            onClick = { onFinish(false) },
                            modifier = Modifier.testTag("onboarding.statement.later"),
                        )
                    }
                }
            }
        }
    }
}

/** Shown while the app reads the account to decide whether the onboarding applies. */
@Composable
fun OnboardingCheckingScreen(modifier: Modifier = Modifier) {
    Box(modifier.fillMaxSize().background(MirachTheme.colors.base.background), contentAlignment = Alignment.Center) {
        CircularProgressIndicator()
    }
}

@Composable
private fun Heading(title: String, text: String) {
    Column(verticalArrangement = Arrangement.spacedBy(MirachSpacing.s)) {
        Text(title, style = MirachTextStyles.titulo, color = MirachTheme.colors.base.foreground, modifier = Modifier.semantics { heading() })
        Text(text, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.mutedForeground)
    }
}

/** The amount on a strong rule, like a figure on a ledger line: `$`, the digits grouped, and the keyboard open. */
@Composable
private fun IncomeField(digits: String, onChange: (String) -> Unit) {
    val colors = MirachTheme.colors.base
    val focus = remember { FocusRequester() }
    var focused by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { focus.requestFocus() }
    Column(verticalArrangement = Arrangement.spacedBy(MirachSpacing.s)) {
        Text(OnboardingMessages.INCOME_LABEL, style = MirachTextStyles.etiqueta, color = colors.mutedForeground)
        BasicTextField(
            value = digits,
            onValueChange = onChange,
            textStyle = MirachTextStyles.numeroGrande.copy(color = colors.foreground),
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            visualTransformation = PesoInput.thousands,
            cursorBrush = SolidColor(colors.primary),
            modifier = Modifier
                .fillMaxWidth()
                .focusRequester(focus)
                .onFocusChanged { focused = it.isFocused }
                .testTag("onboarding.income.field")
                .semantics { contentDescription = OnboardingMessages.INCOME_LABEL },
            decorationBox = { field ->
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(MirachSpacing.s)) {
                    Text("$", style = MirachTextStyles.numeroGrande, color = colors.mutedForeground)
                    Box(Modifier.weight(1f)) {
                        if (digits.isEmpty()) Text("0", style = MirachTextStyles.numeroGrande, color = colors.mutedForeground)
                        field()
                    }
                }
            },
        )
        Box(Modifier.fillMaxWidth().height(if (focused) 2.dp else 1.dp).background(if (focused) colors.primary else colors.input))
    }
}
