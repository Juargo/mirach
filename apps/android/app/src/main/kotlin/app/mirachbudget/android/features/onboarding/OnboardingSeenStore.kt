package app.mirachbudget.android.features.onboarding

import android.content.SharedPreferences

/**
 * Which accounts already went through the first-use onboarding on this device. Kept per device on
 * purpose: the server does not store it yet (issue #133), so a new phone asks again.
 */
interface OnboardingSeenStore {
    fun isSeen(userId: String): Boolean
    fun markSeen(userId: String)
}

/** Plain preferences: a set of user ids, nothing secret. */
class PreferencesOnboardingSeenStore(private val preferences: SharedPreferences) : OnboardingSeenStore {
    override fun isSeen(userId: String): Boolean = userId in seen()

    override fun markSeen(userId: String) {
        // A new set: the one preferences return must never be modified.
        preferences.edit().putStringSet(KEY, seen() + userId).apply()
    }

    private fun seen(): Set<String> = preferences.getStringSet(KEY, emptySet()).orEmpty()

    companion object {
        const val FILE = "onboarding"
        private const val KEY = "seenUserIds"
    }
}
