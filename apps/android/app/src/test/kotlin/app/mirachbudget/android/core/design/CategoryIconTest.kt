package app.mirachbudget.android.core.design

import app.mirachbudget.android.R
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CategoryIconTest {
    /** The API's allowed list (`apps/api/src/domain/value-objects/icono-categoria.ts`), in its order (CLA-11). */
    private val allowList = listOf(
        "shopping-cart", "car", "bus", "pill", "heart-pulse", "house", "zap", "credit-card", "shopping-bag", "package",
        "tv", "coffee", "utensils", "piggy-bank", "trending-up", "paw-print", "book", "shirt", "plane", "gift",
        "smartphone", "dumbbell", "arrow-left-right", "circle-help",
    )

    /** Values CLA-11 dropped: stored rows still carry them, but the picker no longer offers them. */
    private val retired = listOf("fuel", "wifi", "graduation-cap", "shield", "bike", "gamepad-2")

    @Test
    fun thePickerOffersExactlyTheAllowedListInItsOrder() {
        assertEquals(allowList, CategoryIcon.allowedValues)
    }

    @Test
    fun eachValueHasItsOwnDrawableAndSpokenName() {
        assertEquals(R.drawable.ic_categoria_shopping_cart, CategoryIcon.drawable("shopping-cart"))
        assertEquals(R.drawable.ic_categoria_arrow_left_right, CategoryIcon.drawable("arrow-left-right"))
        assertEquals("Transferencias", CategoryIcon.label("arrow-left-right"))
        assertEquals("Carrito de compras", CategoryIcon.label("shopping-cart"))
        assertEquals("Otro", CategoryIcon.label("circle-help"))
        assertEquals(allowList.size, CategoryIcon.options.map { it.drawable }.toSet().size)
    }

    @Test
    fun aRetiredValueStillDrawsItsOwnIconAndNameButIsNotOffered() {
        assertEquals(R.drawable.ic_categoria_gamepad_2, CategoryIcon.drawable("gamepad-2"))
        assertEquals("Combustible", CategoryIcon.label("fuel"))
        for (value in retired) {
            assertNotEquals(R.drawable.ic_categoria_tag, CategoryIcon.drawable(value))
            assertFalse(value in CategoryIcon.allowedValues)
        }
    }

    @Test
    fun noIconOrAnUnknownOneGetsTheGenericTagAndNoName() {
        assertEquals(R.drawable.ic_categoria_tag, CategoryIcon.drawable(null))
        assertEquals(R.drawable.ic_categoria_tag, CategoryIcon.drawable("rocket"))
        assertNull(CategoryIcon.label(null))
        assertNull(CategoryIcon.label("rocket"))
    }
}
