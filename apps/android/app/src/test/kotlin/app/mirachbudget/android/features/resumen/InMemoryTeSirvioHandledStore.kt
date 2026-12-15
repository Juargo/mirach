package app.mirachbudget.android.features.resumen

class InMemoryTeSirvioHandledStore : TeSirvioHandledStore {
    private val handled = mutableSetOf<String>()

    override fun isHandled(ingestaId: String): Boolean = ingestaId in handled

    override fun markHandled(ingestaId: String) {
        handled += ingestaId
    }
}
