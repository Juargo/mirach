package app.mirachbudget.android.features.perfil

import app.mirachbudget.android.core.session.SessionController.MergeState
import app.mirachbudget.android.core.session.SessionController.SignedOutNotice
import app.mirachbudget.android.features.perfil.PerfilViewModel.DeleteFailure
import app.mirachbudget.android.features.perfil.PerfilViewModel.ExportFailure
import app.mirachbudget.android.features.perfil.PerfilViewModel.Failure
import app.mirachbudget.android.features.perfil.PerfilViewModel.LinkFailure
import app.mirachbudget.android.features.perfil.PerfilViewModel.SaveFailure

/**
 * The words of "Perfil": neutral Spanish, "tú" (catalog rules), identical to the iPhone app. The
 * server's own messages are never shown for the codes the app knows (catalog gap 7: some use voseo).
 */
object PerfilMessages {
    const val SAVED = "Perfil guardado"

    /** The delete-account row; the help screen's FAQ quotes it. */
    const val DELETE_ACCOUNT = "Eliminar cuenta"

    internal const val CONNECTION = "Problema de conexión. Revisa tu conexión e inténtalo de nuevo."

    fun load(failure: Failure): String = when (failure) {
        Failure.Connection -> CONNECTION
        Failure.Server -> "No pudimos cargar tu perfil. Inténtalo de nuevo en unos segundos."
    }

    fun save(failure: SaveFailure): String = when (failure) {
        SaveFailure.InvalidName -> "El nombre debe tener entre 1 y 80 caracteres"
        SaveFailure.Connection -> CONNECTION
        SaveFailure.Server -> "No pudimos guardar el nombre. Inténtalo de nuevo."
    }

    fun delete(failure: DeleteFailure): String = when (failure) {
        DeleteFailure.ConfirmationRejected -> "La confirmación no coincide. No se eliminó nada."
        DeleteFailure.Retry -> "No se pudo eliminar la cuenta. Intenta de nuevo."
    }

    // --- sign out on every device (AUTH-06)

    const val SIGN_OUT_EVERYWHERE = "Cerrar sesión en todos los dispositivos"
    const val SIGNING_OUT_EVERYWHERE = "Cerrando sesiones…"
    const val SIGN_OUT_EVERYWHERE_TITLE = "¿Cerrar sesión en todos los dispositivos?"
    const val SIGN_OUT_EVERYWHERE_BODY =
        "Se cerrará la sesión en este y en todos tus otros dispositivos. Tendrás que volver a entrar en cada uno."
    const val SIGN_OUT_EVERYWHERE_CONFIRM = "Cerrar sesión en todos"
    const val SIGN_OUT_EVERYWHERE_FAILED = "No pudimos cerrar las sesiones. Revisa tu conexión e intenta de nuevo."

    // --- statement consent (PRI-06)

    const val CONSENT_TITLE = "Procesamiento de cartolas"
    const val REVOKE_BUTTON = "Revocar consentimiento"
    const val REVOKE_CONFIRM_TITLE = "¿Revocar consentimiento?"
    const val REVOKE_CONFIRM_BODY =
        "No podrás subir nuevas cartolas hasta que vuelvas a aceptarlo. Tus movimientos ya importados no se borran."
    const val REVOKE_CONFIRM = "Revocar"
    const val CANCEL = "Cancelar"
    const val REVOKED = "Consentimiento revocado"

    fun consentText(inForce: Boolean): String =
        if (inForce) {
            "Aceptaste que leamos tus cartolas para calcular tu 50/30/20."
        } else {
            "No has dado tu consentimiento. Te lo pediremos cuando subas una cartola."
        }

    fun revoke(failure: Failure): String = when (failure) {
        Failure.Connection -> CONNECTION
        Failure.Server -> "No pudimos revocar el consentimiento. Inténtalo de nuevo."
    }

    // --- export the data (PRI-04)

    const val EXPORT_ROW = "Exportar mis datos"
    const val EXPORT_TEXT = "Descarga tus movimientos en un archivo CSV."
    const val EXPORT_PREPARING = "Preparando el archivo…"

    fun export(failure: ExportFailure): String = when (failure) {
        ExportFailure.Connection -> "No pudimos exportar tus datos. Revisa tu conexión e inténtalo de nuevo."
        ExportFailure.Generic -> "No pudimos exportar tus datos. Inténtalo de nuevo."
    }

    // --- back up the data (ADR-013)

    const val LINK_TITLE = "Respalda tus datos"
    const val LINK_TEXT = "Vincula tu cuenta para no perder tus datos si borras la app o cambias de teléfono."
    const val LINK_GOOGLE = "Vincular con Google"
    const val LINKED = "Cuenta vinculada"
    const val EXISTING_ACCOUNT_TITLE = "Esa cuenta ya existe"
    const val EXISTING_ACCOUNT_BODY = "Si entras a ella, uniremos los datos de este dispositivo con los de esa cuenta."
    const val EXISTING_ACCOUNT_CONFIRM = "Entrar y unir datos"

    fun link(failure: LinkFailure): String = when (failure) {
        LinkFailure.Connection -> CONNECTION
        LinkFailure.Generic -> "No pudimos vincular la cuenta. Inténtalo de nuevo."
    }

    // --- merge the parked anonymous data (ADR-014)

    const val MERGE_TITLE = "Datos de este dispositivo"
    const val MERGE_TEXT = "Tienes datos guardados de cuando usaste la app sin cuenta."
    const val MERGE_ACTION = "Unir a mi cuenta"
    const val MERGED = "Datos de este dispositivo unidos a tu cuenta"

    /** `null` when the last merge left nothing to explain. */
    fun mergeFailure(state: MergeState): String? = when (state) {
        MergeState.Failed -> "No pudimos unir los datos de este dispositivo. Puedes intentarlo de nuevo desde Perfil."
        MergeState.Unavailable -> "Esos datos ya no están disponibles."
        MergeState.Idle, MergeState.Merging, MergeState.Merged -> null
    }

    fun notice(notice: SignedOutNotice): String = when (notice) {
        SignedOutNotice.AccountDeleted -> "Tu cuenta y tus datos se eliminaron"
    }
}
