package app.mirachbudget.android.features.perfil

import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.DialogProperties
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import app.mirachbudget.android.R
import app.mirachbudget.android.features.ayuda.AyudaMessages
import app.mirachbudget.android.features.ayuda.AyudaRoute
import app.mirachbudget.android.core.design.DialogDestructiveButton
import app.mirachbudget.android.core.design.DialogTextButton
import app.mirachbudget.android.core.design.MirachAlertDialog
import app.mirachbudget.android.core.design.MirachPrimaryButton
import app.mirachbudget.android.core.design.MirachSecondaryButton
import app.mirachbudget.android.core.design.MirachSpacing
import app.mirachbudget.android.core.design.MirachTextField
import app.mirachbudget.android.core.design.MirachTextStyles
import app.mirachbudget.android.core.design.MirachTheme
import app.mirachbudget.android.core.networking.MirachApi
import app.mirachbudget.android.core.session.SessionController.MergeState
import app.mirachbudget.android.features.perfil.PerfilViewModel.AccountSections
import app.mirachbudget.android.features.perfil.PerfilViewModel.DeleteState
import app.mirachbudget.android.features.perfil.PerfilViewModel.LinkState
import app.mirachbudget.android.features.perfil.PerfilViewModel.LoadState
import app.mirachbudget.android.features.perfil.PerfilViewModel.RevokeState
import app.mirachbudget.android.features.perfil.PerfilViewModel.SaveState
import app.mirachbudget.android.features.categorias.CenteredMessage
import app.mirachbudget.android.features.categorias.Loading
import app.mirachbudget.android.features.plan.PlanEstado
import app.mirachbudget.android.features.signin.CredentialManagerGoogleSignIn
import kotlinx.coroutines.launch

/**
 * "Perfil": edit the name, see the email, revoke the statement consent, sign out, delete the account.
 * An anonymous account also links with Google here (ADR-013), and an account with parked anonymous
 * data merges it (ADR-014). [googleWebClientId] is the WEB-type OAuth client.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PerfilRoute(
    viewModel: PerfilViewModel,
    api: MirachApi,
    googleWebClientId: String,
    onPresupuestoChanged: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val isAnonymous by viewModel.isAnonymous.collectAsStateWithLifecycle()
    val hasParked by viewModel.hasParkedAnonymousSession.collectAsStateWithLifecycle()
    val mergeState by viewModel.mergeState.collectAsStateWithLifecycle()
    val sections = AccountSections.of(isAnonymous, hasParked, state.googleLinkAvailable)
    val scope = rememberCoroutineScope()
    // Entering the existing account rebuilds this screen for another person, and leaving the tab
    // drops it: the sign-in and the merge must not be cancelled half way, so they outlive the screen.
    val accountScope = viewModel.viewModelScope
    val activity = LocalContext.current
    val exportDelivery = remember(activity) { AndroidExportDelivery(activity) }
    var confirmingDeletion by rememberSaveable { mutableStateOf(false) }
    // The percentages screen is pushed over the tab, as Categorías opens a category.
    var openedPresupuesto by rememberSaveable { mutableStateOf(false) }
    // The income (48) and the start of the month (51) open the same way.
    var openedIngreso by rememberSaveable { mutableStateOf(false) }
    var openedInicioMes by rememberSaveable { mutableStateOf(false) }
    var openedAyuda by rememberSaveable { mutableStateOf(false) }
    // Runs on entering the tab, cancelled when it goes away; a loaded profile refreshes quietly.
    LaunchedEffect(viewModel) { viewModel.load() }

    if (openedPresupuesto) {
        PerfilPresupuestoRoute(
            api = api,
            onBack = { openedPresupuesto = false },
            onSaved = onPresupuestoChanged,
            modifier = modifier,
        )
        return
    }

    if (openedIngreso) {
        IngresoMensualRoute(api = api, onBack = { openedIngreso = false }, onSaved = onPresupuestoChanged, modifier = modifier)
        return
    }
    if (openedInicioMes) {
        InicioMesRoute(api = api, onBack = { openedInicioMes = false }, onSaved = onPresupuestoChanged, modifier = modifier)
        return
    }

    if (openedAyuda) {
        AyudaRoute(api = api, onBack = { openedAyuda = false }, modifier = modifier)
        return
    }

    Scaffold(
        modifier = modifier,
        containerColor = MirachTheme.colors.base.background,
        topBar = {
            // Figma's «Ajustes» heading: «Título», left-aligned, on the tab's root.
            Text(
                "Perfil",
                style = MirachTextStyles.titulo,
                color = MirachTheme.colors.base.foreground,
                modifier = Modifier
                    .fillMaxWidth()
                    .windowInsetsPadding(TopAppBarDefaults.windowInsets)
                    .padding(horizontal = MirachSpacing.l, vertical = MirachSpacing.m)
                    .semantics { heading() },
            )
        },
    ) { padding ->
        Column(
            Modifier.padding(padding).fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = MirachSpacing.l, vertical = MirachSpacing.m),
            verticalArrangement = Arrangement.spacedBy(MirachSpacing.l),
        ) {
            when (val load = state.load) {
                LoadState.Loading -> Loading("Cargando tu perfil…")
                is LoadState.Failed -> CenteredMessage(PerfilMessages.load(load.failure), "Reintentar", onAction = { scope.launch { viewModel.load() } })
                LoadState.Loaded -> {
                    NameSection(
                        state = state,
                        onChange = viewModel::onNombreChange,
                        onSave = { scope.launch { viewModel.save() } },
                    )
                    state.email?.let { EmailSection(it) }
                    if (sections.link) {
                        LinkSection(
                            state = state,
                            onGoogle = {
                                scope.launch { viewModel.linkWithGoogle(CredentialManagerGoogleSignIn(activity, googleWebClientId)) }
                            },
                        )
                    }
                    // The result stays after the section it came from is gone.
                    if (state.link == LinkState.Linked) ResultText(PerfilMessages.LINKED, isError = false)
                    MergeSection(
                        offered = sections.merge,
                        mergeState = mergeState,
                        enabled = !state.isBusyWithSession,
                        onMerge = { accountScope.launch { viewModel.mergeParkedData() } },
                    )
                    EntryRow(IngresoMensualMessages.ENTRY_ROW, onClick = { openedIngreso = true })
                    PresupuestoRow(onClick = { openedPresupuesto = true })
                    EntryRow(InicioMesMessages.ENTRY_ROW, onClick = { openedInicioMes = true })
                    // Hidden while the plan is unknown (loading, or its request failed).
                    state.plan?.let { PlanSection(PlanEstado.of(it)) }
                    // Hidden while the status is unknown (loading, or its request failed).
                    state.cartolasConsent?.let { inForce ->
                        ConsentSection(state = state, inForce = inForce, onRevoke = viewModel::askRevokeConsent)
                    }
                    EntryRow(AyudaMessages.ENTRY_ROW, onClick = { openedAyuda = true }, modifier = Modifier.testTag("perfil.ayuda"))
                    SessionSection(
                        state = state,
                        offersSignOut = sections.signOut,
                        onSignOut = { scope.launch { viewModel.signOut() } },
                        onSignOutEverywhere = viewModel::askSignOutEverywhere,
                        onExport = { scope.launch { viewModel.exportData(exportDelivery) } },
                        onDelete = { confirmingDeletion = true },
                    )
                }
            }
        }
    }

    if (state.isConfirmingRevocation) {
        RevokeConsentDialog(
            onConfirm = { scope.launch { viewModel.revokeConsent() } },
            onDismiss = viewModel::cancelRevokeConsent,
        )
    }

    if (state.isConfirmingSignOutEverywhere) {
        SignOutEverywhereDialog(
            onConfirm = { scope.launch { viewModel.signOutEverywhere() } },
            onDismiss = viewModel::cancelSignOutEverywhere,
        )
    }

    if (state.isConfirmingExistingAccount) {
        ExistingAccountDialog(
            onConfirm = { accountScope.launch { viewModel.enterExistingAccount() } },
            onDismiss = viewModel::cancelExistingAccount,
        )
    }

    if (confirmingDeletion) {
        DeleteAccountDialog(
            state = state,
            onConfirmationChange = viewModel::onDeleteConfirmationChange,
            onConfirm = { scope.launch { viewModel.deleteAccount() } },
            onDismiss = {
                confirmingDeletion = false
                viewModel.resetDeletion()
            },
        )
    }
}

@Composable
private fun NameSection(state: PerfilViewModel.State, onChange: (String) -> Unit, onSave: () -> Unit) {
    val saving = state.save == SaveState.Saving
    Column(verticalArrangement = Arrangement.spacedBy(MirachSpacing.s)) {
        MirachTextField(
            value = state.nombre,
            onValueChange = { onChange(it.filterNot { c -> c == '\n' || c == '\r' }) },
            label = "Nombre",
            enabled = !state.isBusyWithSession,
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words, imeAction = ImeAction.Done),
            keyboardActions = KeyboardActions(onDone = { if (state.canSave) onSave() }),
        )
        MirachPrimaryButton("Guardar", onClick = onSave, enabled = state.canSave, busy = saving)
        // A live region announces the result without moving focus.
        Column(Modifier.semantics { liveRegion = LiveRegionMode.Polite }) {
            when (val save = state.save) {
                is SaveState.Failed -> Text(PerfilMessages.save(save.failure), style = MirachTextStyles.cuerpo, color = MirachTheme.colors.feedback.errorText)
                SaveState.Saved -> if (!state.hasNameChanges) Text(PerfilMessages.SAVED, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.feedback.successText)
                else -> Unit
            }
        }
    }
}

/** The entry to the percentages screen (screen 49); the Ajustes tab of the design does not exist yet. */
@Composable
private fun PresupuestoRow(onClick: () -> Unit) = EntryRow(PerfilPresupuestoMessages.ENTRY_ROW, onClick)

/** A row that opens a settings screen (48, 49 and 51); the Ajustes tab of the design does not exist yet. */
@Composable
private fun EntryRow(title: String, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Text(
        title,
        style = MirachTextStyles.cuerpo,
        color = MirachTheme.colors.base.foreground,
        modifier = modifier
            .fillMaxWidth()
            .clickable(role = Role.Button, onClick = onClick)
            .heightIn(min = 48.dp)
            .padding(vertical = MirachSpacing.s),
    )
}

@Composable
private fun EmailSection(email: String) {
    Column(verticalArrangement = Arrangement.spacedBy(MirachSpacing.xs)) {
        Text("Correo", style = MirachTextStyles.etiqueta, color = MirachTheme.colors.base.mutedForeground)
        // Read only. It may be Apple's private relay address.
        Text(email, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.foreground)
    }
}

@Composable
private fun PlanSection(estado: PlanEstado) {
    // One element for TalkBack: the title of the section, the plan and its detail read together.
    Column(
        Modifier.testTag("perfil.plan").semantics(mergeDescendants = true) {},
        verticalArrangement = Arrangement.spacedBy(MirachSpacing.xs),
    ) {
        Text(PlanEstado.SECTION_TITLE, style = MirachTextStyles.etiqueta, color = MirachTheme.colors.base.mutedForeground)
        Text(estado.titulo, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.foreground)
        estado.detalle?.let { Text(it, style = MirachTextStyles.etiqueta, color = MirachTheme.colors.base.mutedForeground) }
    }
}

@Composable
private fun ConsentSection(state: PerfilViewModel.State, inForce: Boolean, onRevoke: () -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(MirachSpacing.s)) {
        Text(PerfilMessages.CONSENT_TITLE, style = MirachTextStyles.etiqueta, color = MirachTheme.colors.base.mutedForeground)
        Text(PerfilMessages.consentText(inForce), style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.foreground)
        if (inForce) {
            MirachSecondaryButton(PerfilMessages.REVOKE_BUTTON, onClick = onRevoke, enabled = state.canRevoke)
        }
        // A live region announces the result without moving focus.
        Column(Modifier.semantics { liveRegion = LiveRegionMode.Polite }) {
            when (val revoke = state.revoke) {
                RevokeState.Revoked -> Text(PerfilMessages.REVOKED, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.feedback.successText)
                is RevokeState.Failed -> Text(PerfilMessages.revoke(revoke.failure), style = MirachTextStyles.cuerpo, color = MirachTheme.colors.feedback.errorText)
                else -> Unit
            }
        }
    }
}

/** "Respalda tus datos": only for an anonymous account, only the provider the server offers. */
@Composable
private fun LinkSection(state: PerfilViewModel.State, onGoogle: () -> Unit) {
    Column(Modifier.testTag("perfil.link"), verticalArrangement = Arrangement.spacedBy(MirachSpacing.s)) {
        Text(PerfilMessages.LINK_TITLE, style = MirachTextStyles.etiqueta, color = MirachTheme.colors.base.mutedForeground)
        Text(PerfilMessages.LINK_TEXT, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.foreground)
        MirachSecondaryButton(onClick = onGoogle, enabled = state.canLink) {
            // Google's "G" before the text, as on the welcome screen; the text names the provider.
            Image(painter = painterResource(R.drawable.google_logo), contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(MirachSpacing.s))
            Text(PerfilMessages.LINK_GOOGLE)
        }
        if (state.link == LinkState.Linking) CircularProgressIndicator(Modifier.size(24.dp))
        (state.link as? LinkState.Failed)?.let { ResultText(PerfilMessages.link(it.failure), isError = true) }
    }
}

/**
 * "Datos de este dispositivo": an anonymous session parked beside an ordinary one (ADR-014). The
 * result stays after the parked session is gone, so it is drawn outside the section's guard.
 */
@Composable
private fun MergeSection(offered: Boolean, mergeState: MergeState, enabled: Boolean, onMerge: () -> Unit) {
    val merging = mergeState == MergeState.Merging
    val failure = PerfilMessages.mergeFailure(mergeState)
    if (!offered && !merging && failure == null && mergeState != MergeState.Merged) return
    Column(Modifier.testTag("perfil.merge"), verticalArrangement = Arrangement.spacedBy(MirachSpacing.s)) {
        if (offered) {
            Text(PerfilMessages.MERGE_TITLE, style = MirachTextStyles.etiqueta, color = MirachTheme.colors.base.mutedForeground)
            Text(PerfilMessages.MERGE_TEXT, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.foreground)
            MirachSecondaryButton(PerfilMessages.MERGE_ACTION, onClick = onMerge, enabled = enabled && !merging)
        }
        if (merging) CircularProgressIndicator(Modifier.size(24.dp))
        failure?.let { ResultText(it, isError = true) }
        if (mergeState == MergeState.Merged) ResultText(PerfilMessages.MERGED, isError = false)
    }
}

/** A live region announces the result without moving focus. */
@Composable
private fun ResultText(message: String, isError: Boolean) {
    Text(
        message,
        style = MirachTextStyles.cuerpo,
        color = if (isError) MirachTheme.colors.feedback.errorText else MirachTheme.colors.feedback.successText,
        modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
    )
}

/** Only "Entrar y unir datos" leaves the anonymous account; "Cancelar" sends nothing. */
@Composable
private fun ExistingAccountDialog(onConfirm: () -> Unit, onDismiss: () -> Unit) {
    MirachAlertDialog(
        onDismissRequest = onDismiss,
        title = PerfilMessages.EXISTING_ACCOUNT_TITLE,
        text = { Text(PerfilMessages.EXISTING_ACCOUNT_BODY) },
        confirmButton = { DialogTextButton(PerfilMessages.EXISTING_ACCOUNT_CONFIRM, onConfirm) },
        dismissButton = { DialogTextButton(PerfilMessages.CANCEL, onDismiss) },
    )
}

/** Only "Revocar" sends the revocation. */
@Composable
private fun RevokeConsentDialog(onConfirm: () -> Unit, onDismiss: () -> Unit) {
    MirachAlertDialog(
        onDismissRequest = onDismiss,
        title = PerfilMessages.REVOKE_CONFIRM_TITLE,
        text = { Text(PerfilMessages.REVOKE_CONFIRM_BODY) },
        confirmButton = { DialogTextButton(PerfilMessages.REVOKE_CONFIRM, onConfirm, contentColor = MirachTheme.colors.feedback.errorText) },
        dismissButton = { DialogTextButton(PerfilMessages.CANCEL, onDismiss) },
    )
}

/** Only "Cerrar sesión en todos" sends the request. */
@Composable
private fun SignOutEverywhereDialog(onConfirm: () -> Unit, onDismiss: () -> Unit) {
    MirachAlertDialog(
        onDismissRequest = onDismiss,
        title = PerfilMessages.SIGN_OUT_EVERYWHERE_TITLE,
        text = { Text(PerfilMessages.SIGN_OUT_EVERYWHERE_BODY) },
        confirmButton = { DialogDestructiveButton(PerfilMessages.SIGN_OUT_EVERYWHERE_CONFIRM, onConfirm) },
        dismissButton = { DialogTextButton(PerfilMessages.CANCEL, onDismiss) },
    )
}

@Composable
private fun SessionSection(
    state: PerfilViewModel.State,
    offersSignOut: Boolean,
    onSignOut: () -> Unit,
    onSignOutEverywhere: () -> Unit,
    onExport: () -> Unit,
    onDelete: () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(MirachSpacing.s)) {
        HorizontalDivider(color = MirachTheme.colors.base.border, modifier = Modifier.padding(bottom = MirachSpacing.s))
        // Not offered to an anonymous account: signing out would lose its data (ADR-013).
        if (offersSignOut) {
            MirachSecondaryButton(
                if (state.isSigningOut) "Cerrando sesión…" else "Cerrar sesión",
                onClick = onSignOut,
                enabled = !state.isBusyWithSession,
            )
            MirachSecondaryButton(
                if (state.isSigningOutEverywhere) PerfilMessages.SIGNING_OUT_EVERYWHERE else PerfilMessages.SIGN_OUT_EVERYWHERE,
                onClick = onSignOutEverywhere,
                modifier = Modifier.testTag("perfil.signOutEverywhere"),
                enabled = !state.isBusyWithSession,
            )
            state.signOutEverywhereError?.let { ResultText(it, isError = true) }
        }
        ExportRow(state = state, onClick = onExport)
        // Easy to find, as Google Play requires, and clearly separate from signing out.
        MirachSecondaryButton(onClick = onDelete, enabled = !state.isBusyWithSession) {
            Text(PerfilMessages.DELETE_ACCOUNT, color = MirachTheme.colors.feedback.errorText)
        }
    }
}

/** "Exportar mis datos" (PRI-04): a row with its explanation; busy while the file is prepared. */
@Composable
private fun ExportRow(state: PerfilViewModel.State, onClick: () -> Unit) {
    val exporting = state.export == PerfilViewModel.ExportState.Exporting
    Column(verticalArrangement = Arrangement.spacedBy(MirachSpacing.xs)) {
        Row(
            Modifier
                .fillMaxWidth()
                .clickable(enabled = state.canExport, role = Role.Button, onClick = onClick)
                .heightIn(min = 48.dp)
                .padding(vertical = MirachSpacing.s)
                .semantics(mergeDescendants = true) {
                    if (exporting) stateDescription = PerfilMessages.EXPORT_PREPARING
                },
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(MirachSpacing.s),
        ) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(MirachSpacing.xs)) {
                Text(PerfilMessages.EXPORT_ROW, style = MirachTextStyles.cuerpo, color = MirachTheme.colors.base.foreground)
                Text(PerfilMessages.EXPORT_TEXT, style = MirachTextStyles.etiqueta, color = MirachTheme.colors.base.mutedForeground)
            }
            if (exporting) CircularProgressIndicator(Modifier.size(24.dp))
        }
        (state.export as? PerfilViewModel.ExportState.Failed)?.let { ResultText(PerfilMessages.export(it.failure), isError = true) }
    }
}

/** The irreversible step: the person types the word before the red button wakes up. */
@Composable
private fun DeleteAccountDialog(
    state: PerfilViewModel.State,
    onConfirmationChange: (String) -> Unit,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
) {
    val deleting = state.delete == DeleteState.Deleting
    MirachAlertDialog(
        // Once the request is out there is no going back.
        onDismissRequest = { if (!deleting) onDismiss() },
        properties = DialogProperties(dismissOnBackPress = !deleting, dismissOnClickOutside = !deleting),
        title = "Esta acción no se puede deshacer",
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Se eliminarán tu cuenta, tus cartolas, tus movimientos, tus categorías y tus patrones. No podrás recuperarlos.")
                Text(
                    "Para confirmar, escribe ${PerfilViewModel.CONFIRMATION_WORD}.",
                    color = MirachTheme.colors.base.mutedForeground,
                )
                // No autocorrect or capitals: the word must be typed exactly.
                MirachTextField(
                    value = state.deleteConfirmation,
                    onValueChange = onConfirmationChange,
                    label = PerfilViewModel.CONFIRMATION_WORD,
                    enabled = !deleting,
                    keyboardOptions = KeyboardOptions(
                        capitalization = KeyboardCapitalization.None,
                        autoCorrectEnabled = false,
                        keyboardType = KeyboardType.Ascii,
                        imeAction = ImeAction.Done,
                    ),
                )
                (state.delete as? DeleteState.Failed)?.let {
                    Text(
                        PerfilMessages.delete(it.failure),
                        style = MirachTextStyles.cuerpo,
                        color = MirachTheme.colors.feedback.errorText,
                        modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                    )
                }
            }
        },
        confirmButton = {
            DialogDestructiveButton(if (deleting) "Eliminando cuenta…" else "Eliminar definitivamente", onConfirm, enabled = state.canDelete)
        },
        dismissButton = { DialogTextButton("Cancelar", onDismiss, enabled = !deleting) },
    )
}
