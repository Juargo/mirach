package app.mirachbudget.android.features.subircartola

import app.mirachbudget.android.features.subircartola.SubirCartolaSamples.commitResult
import app.mirachbudget.android.features.subircartola.SubirCartolaSamples.preview
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** S1-S3: a preview that finishes while the Subir tab is hidden leaves a «cartola lista» notice. */
class SubirCartolaStatementReadyTest : SubirCartolaTestBase() {
    /** Previews a file with the Subir tab hidden. */
    private suspend fun hiddenDeciding(): SubirCartolaViewModel {
        api.onPreviewIngesta = { _, _ -> preview() }
        val vm = started()
        vm.setUploadTabVisible(false)
        vm.chooseFile(FakeSource("cartola.pdf"))
        return vm
    }

    @Test
    fun `a preview finishing with the tab hidden sets the notice with the bank`() = runTest {
        val vm = hiddenDeciding()

        assertEquals("Banco de Chile", vm.state.value.statementReadyBank)
        assertEquals("Tu cartola de Banco de Chile está lista", SubirCartolaMessages.statementReady("Banco de Chile"))
        assertEquals("Revisar ›", SubirCartolaMessages.STATEMENT_READY_ACTION)
    }

    @Test
    fun `a preview finishing on the visible tab sets no notice`() = runTest {
        val vm = deciding()

        assertNull(vm.state.value.statementReadyBank)
    }

    @Test
    fun `opening the tab clears the notice`() = runTest {
        val vm = hiddenDeciding()

        vm.setUploadTabVisible(true)

        assertNull(vm.state.value.statementReadyBank)
    }

    @Test
    fun `discarding the preview clears the notice`() = runTest {
        val vm = hiddenDeciding()

        vm.discard()

        assertNull(vm.state.value.statementReadyBank)
    }

    @Test
    fun `ending the session clears the notice`() = runTest {
        val vm = hiddenDeciding()

        vm.discardAll()

        assertNull(vm.state.value.statementReadyBank)
    }

    @Test
    fun `committing the preview clears the notice`() = runTest {
        val vm = hiddenDeciding()
        api.onCommitIngesta = { _, _, _ -> commitResult }

        vm.uploadAsIs()

        assertNull(vm.state.value.statementReadyBank)
    }
}
