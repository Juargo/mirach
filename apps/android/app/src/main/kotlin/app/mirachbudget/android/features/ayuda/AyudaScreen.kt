package app.mirachbudget.android.features.ayuda

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import app.mirachbudget.android.BuildConfig
import app.mirachbudget.android.core.design.MirachSecondaryButton
import app.mirachbudget.android.core.design.MirachSpacing
import app.mirachbudget.android.core.design.MirachTextStyles
import app.mirachbudget.android.core.design.MirachTheme
import app.mirachbudget.android.core.design.ScreenBar
import app.mirachbudget.android.core.networking.LegalDocuments
import app.mirachbudget.android.core.networking.MirachApi
import app.mirachbudget.android.core.networking.ProductEvent
import app.mirachbudget.android.core.networking.sendEventQuietly
import app.mirachbudget.android.features.subircartola.GuiaBancoScreen
import kotlinx.coroutines.launch

/**
 * "Ayuda y soporte": FAQ (SOP-02), support contact (SOP-01) and the app version. Opened over the
 * Perfil tab; the per-bank guide is the same screen the upload opens, shown over this one.
 */
@Composable
fun AyudaRoute(api: MirachApi, onBack: () -> Unit, modifier: Modifier = Modifier) {
    val scope = rememberCoroutineScope()
    var showingGuide by rememberSaveable { mutableStateOf(false) }
    var guideBank by rememberSaveable { mutableStateOf<String?>(null) }
    if (showingGuide) {
        GuiaBancoScreen(
            selected = guideBank,
            onSelect = { bank ->
                guideBank = bank
                if (bank != null) scope.launch { api.sendEventQuietly(ProductEvent.BankGuideOpened(bank, ProductEvent.BankGuideOpened.Origin.Ayuda)) }
            },
            onClose = { showingGuide = false; guideBank = null },
            modifier = modifier,
        )
        return
    }
    val context = LocalContext.current
    var mailNotice by rememberSaveable { mutableStateOf(false) }
    BackHandler(onBack = onBack)
    Scaffold(
        modifier = modifier,
        containerColor = MirachTheme.colors.base.background,
        topBar = { ScreenBar(AyudaMessages.TITLE, onBack = onBack) },
    ) { padding ->
        Column(
            Modifier.padding(padding).fillMaxSize().verticalScroll(rememberScrollState())
                .padding(horizontal = MirachSpacing.l, vertical = MirachSpacing.m),
            verticalArrangement = Arrangement.spacedBy(MirachSpacing.m),
        ) {
            SectionTitle(AyudaMessages.FAQ_TITLE)
            AyudaMessages.faq.forEach { item ->
                FaqEntry(
                    item,
                    onOpenGuide = { showingGuide = true },
                    onOpenPrivacy = { open(context, Intent(Intent.ACTION_VIEW, Uri.parse(LegalDocuments.PRIVACIDAD_URL))) },
                )
            }
            SectionTitle(AyudaMessages.CONTACT_TITLE)
            Text(AyudaMessages.CONTACT_TEXT, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.foreground)
            MirachSecondaryButton(
                AyudaMessages.CONTACT_BUTTON,
                onClick = {
                    val mail = SoporteContacto.mailto(BuildConfig.VERSION_NAME, BuildConfig.VERSION_CODE)
                    mailNotice = !open(context, Intent(Intent.ACTION_SENDTO, Uri.parse(mail)))
                },
                modifier = Modifier.testTag("ayuda.escribir"),
            )
            SelectionContainer {
                Text(SoporteContacto.EMAIL, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.mutedForeground)
            }
            if (mailNotice) {
                Text(
                    AyudaMessages.noMailApp(SoporteContacto.EMAIL),
                    style = MirachTextStyles.cuerpo,
                    color = MirachTheme.colors.feedback.errorText,
                    modifier = Modifier.testTag("ayuda.sinCorreo"),
                )
            }
            Text(
                AyudaMessages.versionLabel(BuildConfig.VERSION_NAME, BuildConfig.VERSION_CODE),
                style = MirachTextStyles.cuerpo,
                color = MirachTheme.colors.base.mutedForeground,
                modifier = Modifier.testTag("ayuda.version"),
            )
        }
    }
}

@Composable
private fun SectionTitle(text: String) {
    Text(
        text,
        style = MirachTextStyles.titulo,
        color = MirachTheme.colors.base.foreground,
        modifier = Modifier.semantics { heading() },
    )
}

@Composable
private fun FaqEntry(item: FaqItem, onOpenGuide: () -> Unit, onOpenPrivacy: () -> Unit) {
    if (item.action == FaqAction.OpensGuide) {
        MirachSecondaryButton(onClick = onOpenGuide, modifier = Modifier.testTag("ayuda.guia")) {
            Row(Modifier.fillMaxWidth()) {
                Text(item.question)
                Spacer(Modifier.weight(1f))
                Text("›", modifier = Modifier.clearAndSetSemantics {})
            }
        }
        return
    }
    Column(verticalArrangement = Arrangement.spacedBy(MirachSpacing.xs)) {
        Text(item.question, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.foreground)
        Text(item.answer.orEmpty(), style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.mutedForeground)
        if (item.action == FaqAction.OpensPrivacy) {
            Text(
                AyudaMessages.PRIVACY_LINK,
                style = MirachTextStyles.cuerpo,
                color = MirachTheme.colors.base.foreground,
                modifier = Modifier.clickable(role = Role.Button, onClick = onOpenPrivacy).testTag("ayuda.privacidad"),
            )
        }
    }
}

/** Starts [intent]; `false` when no app can take it. */
private fun open(context: Context, intent: Intent): Boolean = try {
    context.startActivity(intent)
    true
} catch (_: ActivityNotFoundException) {
    false
}
