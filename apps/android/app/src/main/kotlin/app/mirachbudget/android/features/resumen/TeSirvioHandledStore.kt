package app.mirachbudget.android.features.resumen

import android.content.SharedPreferences

/**
 * Which imports already had their «¿Te sirvió este resumen?» card answered or dismissed on this
 * device, so the card shows once per import.
 */
interface TeSirvioHandledStore {
    fun isHandled(ingestaId: String): Boolean
    fun markHandled(ingestaId: String)
}

/** Plain preferences: a set of import ids, nothing secret. */
class PreferencesTeSirvioHandledStore(private val preferences: SharedPreferences) : TeSirvioHandledStore {
    override fun isHandled(ingestaId: String): Boolean = ingestaId in handled()

    override fun markHandled(ingestaId: String) {
        // A new set: the one preferences return must never be modified.
        preferences.edit().putStringSet(KEY, handled() + ingestaId).apply()
    }

    private fun handled(): Set<String> = preferences.getStringSet(KEY, emptySet()).orEmpty()

    companion object {
        const val FILE = "te_sirvio"
        private const val KEY = "handledIngestaIds"
    }
}
