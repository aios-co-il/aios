package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Test

class AppColorModeTest {

    @Test
    fun readsTheStoredMode() {
        assertEquals(AppColorMode.LIGHT, AppColorMode.of("light", ""))
        assertEquals(AppColorMode.DARK, AppColorMode.of("dark", "zumi"))
    }

    @Test
    fun startsDarkUntilOneIsPicked() {
        assertEquals(AppColorMode.DARK, AppColorMode.of(null, ""))
        assertEquals(AppColorMode.DARK, AppColorMode.of("sepia", ""))
    }

    @Test
    fun startsLightInZumisOwnApp() {
        assertEquals(AppColorMode.LIGHT, AppColorMode.of(null, "zumi"))
    }
}
