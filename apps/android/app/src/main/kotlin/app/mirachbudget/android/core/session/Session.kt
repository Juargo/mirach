package app.mirachbudget.android.core.session

import java.time.Instant

/**
 * A signed-in session as the API returns it (`AuthLoginResponse`). [isAnonymous] marks an account
 * with no Google identity yet (ADR-013): `GET /api/auth/me` does not say it, so the app keeps it
 * with the session.
 */
data class Session(val token: String, val userId: String, val expiresAt: Instant, val isAnonymous: Boolean = false)

/**
 * Where the session lives between launches. An interface so tests use an in-memory fake while the
 * app uses [EncryptedSessionStore].
 */
interface SessionStore {
    /** The saved session, or null when there is none or what was stored cannot be read. */
    fun load(): Session?

    /** Throws when the write fails: better an error than a session that vanishes next launch. */
    fun save(session: Session)

    /** Throws when the stored session could not be deleted (it would come back next launch). */
    fun clear()

    /** The parked anonymous session, or null when there is none or it cannot be read. */
    fun loadAnonymousBackup(): Session?

    /**
     * Keeps the anonymous session in a SEPARATE slot that [clear] never touches, so the data of an
     * anonymous account can be recovered after the person enters an existing account (ADR-013).
     * Throws when the write fails.
     */
    fun saveAnonymousBackup(session: Session)

    /** Removes the parked session once its data was merged, or can no longer be (ADR-014). Throws when it could not be deleted. */
    fun clearAnonymousBackup()
}
