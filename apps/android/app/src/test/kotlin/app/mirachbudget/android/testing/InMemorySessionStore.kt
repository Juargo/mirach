package app.mirachbudget.android.testing

import app.mirachbudget.android.core.session.Session
import app.mirachbudget.android.core.session.SessionStore

class InMemorySessionStore(
    private var session: Session? = null,
    private var anonymousBackup: Session? = null,
) : SessionStore {
    var failOnSave = false
    var failOnClear = false
    var failOnSaveBackup = false
    var failOnClearBackup = false

    override fun load(): Session? = session

    override fun save(session: Session) {
        if (failOnSave) throw IllegalStateException("save failed")
        this.session = session
    }

    override fun clear() {
        if (failOnClear) throw IllegalStateException("clear failed")
        session = null
    }

    override fun loadAnonymousBackup(): Session? = anonymousBackup

    override fun saveAnonymousBackup(session: Session) {
        if (failOnSaveBackup) throw IllegalStateException("backup save failed")
        anonymousBackup = session
    }

    override fun clearAnonymousBackup() {
        if (failOnClearBackup) throw IllegalStateException("backup clear failed")
        anonymousBackup = null
    }
}
