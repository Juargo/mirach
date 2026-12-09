package app.mirachbudget.android.features.subircartola

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.clearAndSetSemantics
import app.mirachbudget.android.core.design.InfoPanel
import app.mirachbudget.android.core.design.MirachSecondaryButton
import app.mirachbudget.android.core.design.MirachSpacing
import app.mirachbudget.android.core.design.MirachTextStyles
import app.mirachbudget.android.core.design.MirachTheme
import app.mirachbudget.android.core.design.ScreenBar

/**
 * Screen 17: the five banks, and the numbered steps of the chosen one. [selected] is the chosen
 * bank's name (`null` shows the list); back goes from the steps to the list, then to the upload.
 */
@Composable
internal fun GuiaBancoScreen(
    selected: String?,
    onSelect: (String?) -> Unit,
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val guide = GuiaBanco.all.firstOrNull { it.name == selected }
    val onBack = if (guide != null) ({ onSelect(null) }) else onClose
    BackHandler(onBack = onBack)
    Scaffold(
        modifier = modifier,
        containerColor = MirachTheme.colors.base.background,
        topBar = { ScreenBar(guide?.name ?: SubirCartolaMessages.GUIDE_TITLE, onBack = onBack) },
    ) { padding ->
        Column(
            Modifier.padding(padding).fillMaxSize().verticalScroll(rememberScrollState())
                .padding(horizontal = MirachSpacing.l, vertical = MirachSpacing.m),
            verticalArrangement = Arrangement.spacedBy(MirachSpacing.m),
        ) {
            if (guide == null) BankList(onSelect) else Steps(guide)
        }
    }
}

@Composable
private fun BankList(onSelect: (String) -> Unit) {
    Text(SubirCartolaMessages.GUIDE_CHOOSE_BANK, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.mutedForeground)
    GuiaBanco.all.forEach { bank ->
        MirachSecondaryButton(onClick = { onSelect(bank.name) }, modifier = Modifier.testTag("guia.banco.${bank.name}")) {
            Row(Modifier.fillMaxWidth()) {
                Text(bank.name)
                Spacer(Modifier.weight(1f))
                Text("›", modifier = Modifier.clearAndSetSemantics {})
            }
        }
    }
}

@Composable
private fun Steps(guide: GuiaBanco) {
    InfoPanel(Modifier.testTag("guia.pasos")) {
        guide.steps.forEachIndexed { index, step ->
            Text(
                "${index + 1}. $step",
                style = MirachTextStyles.cuerpo,
                color = MirachTheme.colors.base.foreground,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}
