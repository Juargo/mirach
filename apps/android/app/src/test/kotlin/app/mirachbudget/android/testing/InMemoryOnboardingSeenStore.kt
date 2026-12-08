package app.mirachbudget.android.testing

import app.mirachbudget.android.features.onboarding.OnboardingSeenStore

class InMemoryOnboardingSeenStore(seen: Set<String> = emptySet()) : OnboardingSeenStore {
    private val seen = seen.toMutableSet()

    override fun isSeen(userId: String): Boolean = userId in seen

    override fun markSeen(userId: String) {
        seen += userId
    }
}
