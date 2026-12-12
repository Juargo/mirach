package app.mirachbudget.android.features.registromanual

import app.mirachbudget.android.core.networking.ApiException
import app.mirachbudget.android.core.networking.Bucket
import app.mirachbudget.android.core.networking.CatalogoCategorias
import app.mirachbudget.android.core.networking.CategoriaCatalogo
import app.mirachbudget.android.core.networking.MovimientoManualException
import app.mirachbudget.android.core.networking.NuevaCategoria
import app.mirachbudget.android.core.networking.NuevoMovimientoManual
import app.mirachbudget.android.core.networking.SessionExpiredException
import app.mirachbudget.android.features.registromanual.RegistroManualViewModel.Campo
import app.mirachbudget.android.features.registromanual.RegistroManualViewModel.CatalogState
import app.mirachbudget.android.features.registromanual.RegistroManualViewModel.Paso
import app.mirachbudget.android.features.registromanual.RegistroManualViewModel.Tipo
import app.mirachbudget.android.testing.FakeMirachApi
import java.io.IOException
import java.time.LocalDate
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RegistroManualViewModelTest {
    private val today = LocalDate.of(2026, 12, 11)
    private val restaurantes = CategoriaCatalogo("c-rest", "Restaurantes", Bucket.Deseos, "utensils")
    private val supermercado = CategoriaCatalogo("c-super", "Supermercado", Bucket.Necesidades, "shopping-cart")
    private val catalog = CatalogoCategorias(listOf(restaurantes, supermercado))
    private val api = FakeMirachApi().apply { onCategorias = { catalog } }
    private fun viewModel() = RegistroManualViewModel(api, today = { today })

    private val saved get() = lastViewModel?.current?.savedCount ?: 0
    private var lastViewModel: RegistroManualViewModel? = null

    private val RegistroManualViewModel.current get() = state.value

    /** A Gasto filled in and showing the summary. */
    private suspend fun gastoInSummary(): RegistroManualViewModel = viewModel().also {
        lastViewModel = it
        it.loadCatalogIfNeeded()
        it.setMonto("4500")
        it.setDescripcion("  Almuerzo ")
        it.selectCategoria("c-rest")
        it.review()
        assertEquals(Paso.Resumen, it.current.paso)
    }

    // --- the form

    @Test
    fun startsAsAGastoOnTodayWithNothingTyped() {
        val vm = viewModel()

        assertEquals(Tipo.Gasto, vm.current.tipo)
        assertEquals(today, vm.current.fecha)
        assertEquals("", vm.current.monto)
        assertEquals("", vm.current.descripcion)
        assertNull(vm.current.categoriaId)
        assertEquals(Paso.Formulario, vm.current.paso)
        assertTrue(vm.current.errores.isEmpty())
    }

    @Test
    fun theAmountKeepsOnlyDigitsAndDropsLeadingZeros() {
        val vm = viewModel()

        vm.setMonto("$ 01.234,5")

        assertEquals("12345", vm.current.monto)
    }

    @Test
    fun changingTheTypeKeepsWhatWasTyped() = runTest {
        val vm = viewModel()
        vm.setMonto("900")
        vm.setDescripcion("Taxi")

        vm.setTipo(Tipo.Ingreso)

        assertEquals(Tipo.Ingreso, vm.current.tipo)
        assertEquals("900", vm.current.monto)
        assertEquals("Taxi", vm.current.descripcion)
    }

    @Test
    fun theCategoriesLoadOnceAndAreOnlyNeededForAGasto() = runTest {
        val vm = viewModel()
        vm.setTipo(Tipo.Ingreso)

        vm.loadCatalogIfNeeded()
        assertEquals(0, api.categoriasCalls)

        vm.setTipo(Tipo.Gasto)
        vm.loadCatalogIfNeeded()
        vm.loadCatalogIfNeeded()

        assertEquals(CatalogState.Loaded(catalog), vm.current.catalog)
        assertEquals(1, api.categoriasCalls)
    }

    @Test
    fun aFailedCatalogCanBeRetried() = runTest {
        api.onCategorias = { throw IOException("offline") }
        val vm = viewModel()
        vm.loadCatalogIfNeeded()
        assertEquals(CatalogState.Failed, vm.current.catalog)

        api.onCategorias = { catalog }
        vm.retryCatalog()

        assertEquals(CatalogState.Loaded(catalog), vm.current.catalog)
    }

    // --- local validation (the server still decides)

    @Test
    fun anEmptyGastoMarksTheAmountTheDescriptionAndTheCategoryAndShowsNoSummary() = runTest {
        val vm = viewModel()

        vm.review()

        assertEquals(Paso.Formulario, vm.current.paso)
        assertEquals(setOf(Campo.Monto, Campo.Descripcion, Campo.Categoria), vm.current.errores.keys)
        assertEquals("Escribe un monto mayor que cero.", vm.current.errores[Campo.Monto])
        assertEquals("Escribe una descripción.", vm.current.errores[Campo.Descripcion])
        assertEquals("Elige una categoría.", vm.current.errores[Campo.Categoria])
        assertTrue(api.registrarManualCalls.isEmpty())
    }

    @Test
    fun anIngresoNeedsNoCategory() = runTest {
        val vm = viewModel()
        vm.setTipo(Tipo.Ingreso)
        vm.setMonto("1200000")
        vm.setDescripcion("Sueldo")

        vm.review()

        assertEquals(Paso.Resumen, vm.current.paso)
        assertTrue(vm.current.errores.isEmpty())
    }

    @Test
    fun aZeroAmountIsNotAnAmount() = runTest {
        val vm = viewModel()
        vm.setTipo(Tipo.Ingreso)
        vm.setMonto("000")
        vm.setDescripcion("Nada")

        vm.review()

        assertEquals(setOf(Campo.Monto), vm.current.errores.keys)
    }

    @Test
    fun aFutureDateIsRefusedBeforeAskingTheServer() = runTest {
        val vm = viewModel()
        vm.setTipo(Tipo.Ingreso)
        vm.setMonto("10")
        vm.setDescripcion("Mañana")
        vm.setFecha(today.plusDays(1))

        vm.review()

        assertEquals(Paso.Formulario, vm.current.paso)
        assertEquals("La fecha no puede ser futura.", vm.current.errores[Campo.Fecha])
    }

    @Test
    fun aDescriptionOfOnlySpacesOrOver500CharactersIsRefused() = runTest {
        val vm = viewModel()
        vm.setTipo(Tipo.Ingreso)
        vm.setMonto("10")
        vm.setDescripcion("   ")
        vm.review()
        assertEquals("Escribe una descripción.", vm.current.errores[Campo.Descripcion])

        vm.setDescripcion("x".repeat(501))
        vm.review()
        assertEquals("La descripción es demasiado larga.", vm.current.errores[Campo.Descripcion])

        vm.setDescripcion("x".repeat(500))
        vm.review()
        assertEquals(Paso.Resumen, vm.current.paso)
    }

    @Test
    fun editingAFieldClearsItsOwnErrorOnly() = runTest {
        val vm = viewModel()
        vm.review()

        vm.setMonto("5")

        assertEquals(setOf(Campo.Descripcion, Campo.Categoria), vm.current.errores.keys)
    }

    // --- S4: the summary comes before the API

    @Test
    fun theSummaryIsShownWithoutCallingTheApiAndGoingBackKeepsEverything() = runTest {
        val vm = gastoInSummary()

        assertTrue(api.registrarManualCalls.isEmpty())
        vm.backToForm()

        assertEquals(Paso.Formulario, vm.current.paso)
        assertEquals("4500", vm.current.monto)
        assertEquals("  Almuerzo ", vm.current.descripcion)
        assertEquals("c-rest", vm.current.categoriaId)
    }

    @Test
    fun confirmingSendsTheGastoWithItsCategoryAndTheTrimmedDescription() = runTest {
        val vm = gastoInSummary()

        vm.confirm()

        assertEquals(listOf<NuevoMovimientoManual>(NuevoMovimientoManual.Gasto(today, "Almuerzo", 4_500, restaurantes)), api.registrarManualCalls)
        assertEquals(1, saved)
    }

    @Test
    fun anIngresoIsSentWithoutCategoryEvenIfOneWasPickedBefore() = runTest {
        val vm = viewModel()
        vm.loadCatalogIfNeeded()
        vm.selectCategoria("c-rest")
        vm.setTipo(Tipo.Ingreso)
        vm.setMonto("1200000")
        vm.setDescripcion("Sueldo")
        vm.setFecha(LocalDate.of(2026, 12, 1))
        vm.review()

        vm.confirm()

        assertEquals(listOf<NuevoMovimientoManual>(NuevoMovimientoManual.Ingreso(LocalDate.of(2026, 12, 1), "Sueldo", 1_200_000)), api.registrarManualCalls)
    }

    @Test
    fun afterSavingTheFormIsEmptyAgainAndTheCatalogIsKept() = runTest {
        val vm = gastoInSummary()

        vm.confirm()

        assertEquals(Paso.Formulario, vm.current.paso)
        assertEquals("", vm.current.monto)
        assertEquals("", vm.current.descripcion)
        assertNull(vm.current.categoriaId)
        assertFalse(vm.current.isSaving)
        assertEquals(CatalogState.Loaded(catalog), vm.current.catalog)
    }

    @Test
    fun aSecondConfirmWhileTheRequestRunsSendsNothingMore() = runTest {
        val gate = CompletableDeferred<Unit>()
        api.onRegistrarMovimientoManual = { gate.await() }
        val vm = gastoInSummary()

        val first = launch { vm.confirm() }
        runCurrent()
        assertTrue(vm.current.isSaving)
        vm.confirm()
        gate.complete(Unit)
        first.join()

        assertEquals(1, api.registrarManualCalls.size)
        assertEquals(1, saved)
    }

    // --- S5: errors

    private suspend fun rejectedWith(code: String?): RegistroManualViewModel {
        api.onRegistrarMovimientoManual = { throw MovimientoManualException.Rechazado(code) }
        return gastoInSummary().also { it.confirm() }
    }

    @Test
    fun eachCodeMarksTheFieldItNamesAndKeepsWhatWasTyped() = runTest {
        val expected = mapOf(
            "FECHA_FUTURA" to Campo.Fecha,
            "DESCRIPCION_VACIA" to Campo.Descripcion,
            "DESCRIPCION_LARGA" to Campo.Descripcion,
            "MONTO_INVALIDO" to Campo.Monto,
            "MONTO_OVERFLOW" to Campo.Monto,
            "SIN_MONTOS" to Campo.Monto,
            "MONTO_NEGATIVO" to Campo.Monto,
            "CATEGORIA_FUERA_DE_CATALOGO" to Campo.Categoria,
            "BUCKET_CATEGORIA_NO_CONCUERDA" to Campo.Categoria,
        )
        expected.forEach { (code, campo) ->
            val vm = rejectedWith(code)

            assertEquals(code, setOf(campo), vm.current.errores.keys)
            assertNotNull(code, vm.current.errores[campo])
            assertEquals(code, Paso.Formulario, vm.current.paso)
            assertEquals(code, "4500", vm.current.monto)
            assertEquals(code, "  Almuerzo ", vm.current.descripcion)
            assertNull(code, vm.current.aviso)
            assertFalse(code, vm.current.isSaving)
        }
        assertEquals(0, saved)
    }

    @Test
    fun theFutureDateMessageIsTheOneOfScreen42() = runTest {
        assertEquals("La fecha no puede ser futura.", rejectedWith("FECHA_FUTURA").current.errores[Campo.Fecha])
    }

    @Test
    fun aCategoryTheServerDoesNotKnowIsDroppedAndTheCatalogReloaded() = runTest {
        val vm = rejectedWith("CATEGORIA_FUERA_DE_CATALOGO")

        assertNull(vm.current.categoriaId)
        assertEquals(2, api.categoriasCalls)
    }

    @Test
    fun aMalformedBodyOrAnUnknownCodeIsAGenericMessageOnTheSummary() = runTest {
        listOf("BODY_INVALIDO", "OTRO_CODIGO", null).forEach { code ->
            val vm = rejectedWith(code)

            assertTrue(vm.current.errores.isEmpty())
            assertEquals("No pudimos guardar el movimiento. Inténtalo de nuevo.", vm.current.aviso)
            assertEquals(Paso.Resumen, vm.current.paso)
            assertFalse(vm.current.isSaving)
        }
    }

    @Test
    fun theFreePlanShowsThePlusMessage() = runTest {
        api.onRegistrarMovimientoManual = { throw MovimientoManualException.PlusRequerido() }
        val vm = gastoInSummary()

        vm.confirm()

        assertEquals("Esta función es parte de Mirach Plus.", vm.current.aviso)
        assertEquals(Paso.Resumen, vm.current.paso)
        assertEquals(0, saved)
    }

    @Test
    fun aConnectionFailureAndAnyOtherFailureUseTheGenericTexts() = runTest {
        api.onRegistrarMovimientoManual = { throw IOException("offline") }
        val vm = gastoInSummary()
        vm.confirm()
        assertEquals("No pudimos guardar el movimiento. Revisa tu conexión e inténtalo de nuevo.", vm.current.aviso)

        api.onRegistrarMovimientoManual = { throw ApiException(500) }
        vm.confirm()
        assertEquals("No pudimos guardar el movimiento. Inténtalo de nuevo.", vm.current.aviso)
        assertEquals("4500", vm.current.monto)
        assertEquals(0, saved)
    }

    @Test
    fun anExpiredSessionShowsNothingAndKeepsTheInput() = runTest {
        api.onRegistrarMovimientoManual = { throw SessionExpiredException() }
        val vm = gastoInSummary()

        vm.confirm()

        assertNull(vm.current.aviso)
        assertTrue(vm.current.errores.isEmpty())
        assertFalse(vm.current.isSaving)
        assertEquals("4500", vm.current.monto)
    }

    @Test
    fun retryingAfterAFailureSendsAgain() = runTest {
        api.onRegistrarMovimientoManual = { throw ApiException(500) }
        val vm = gastoInSummary()
        vm.confirm()

        api.onRegistrarMovimientoManual = {}
        vm.confirm()

        assertEquals(2, api.registrarManualCalls.size)
        assertNull(vm.current.aviso)
        assertEquals(1, saved)
    }

    // --- a category created from the sheet

    @Test
    fun aCreatedCategoryJoinsTheCatalogAndIsPicked() = runTest {
        val nueva = CategoriaCatalogo("c-new", "Mascotas", Bucket.Deseos, null)
        api.onCrearCategoria = { nueva }
        val vm = viewModel()
        vm.loadCatalogIfNeeded()

        vm.createCategory(NuevaCategoria("Mascotas", Bucket.Deseos, patron = null, icono = null))

        assertEquals(CatalogState.Loaded(CatalogoCategorias(catalog.categorias + nueva)), vm.current.catalog)
        assertEquals("c-new", vm.current.categoriaId)
        assertEquals(1, vm.current.createdCategoryCount)
    }

    @Test
    fun theCatalogChangingElsewhereMakesItReadAgain() = runTest {
        val vm = viewModel()
        vm.loadCatalogIfNeeded()

        vm.catalogDidChange()
        assertEquals(CatalogState.Idle, vm.current.catalog)
        vm.loadCatalogIfNeeded()

        assertEquals(2, api.categoriasCalls)
    }
}
