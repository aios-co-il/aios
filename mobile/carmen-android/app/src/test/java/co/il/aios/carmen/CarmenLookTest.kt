package co.il.aios.carmen

import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CarmenLookTest {

    @Test
    fun readsTheCharacterStyle() {
        assertEquals(
            CarmenLook.CHARACTER,
            CarmenLook.parseStyle(JSONArray("""[{"setting_value":{"style":"character"}}]""")),
        )
    }

    @Test
    fun readsTheMiniMeStyle() {
        assertEquals(
            CarmenLook.MINIME,
            CarmenLook.parseStyle(JSONArray("""[{"setting_value":{"style":"minime"}}]""")),
        )
    }

    @Test
    fun defaultsToOrbsWhenNothingOrSomethingUnknownIsStored() {
        assertEquals(CarmenLook.ORBS, CarmenLook.parseStyle(JSONArray("[]")))
        assertEquals(CarmenLook.ORBS, CarmenLook.parseStyle(JSONArray("""[{"setting_value":{"style":"orbs"}}]""")))
        assertEquals(CarmenLook.ORBS, CarmenLook.parseStyle(JSONArray("""[{"setting_value":{"style":"robot"}}]""")))
        assertEquals(CarmenLook.ORBS, CarmenLook.parseStyle(JSONArray("""[{"setting_value":null}]""")))
    }

    @Test
    fun anAppBuiltAsOneCharacterShowsItWhateverWasPicked() {
        assertEquals(CarmenLook.ZUMI, CarmenLook.shownStyle(CarmenLook.ZUMI, null))
        assertEquals(CarmenLook.ZUMI, CarmenLook.shownStyle(CarmenLook.ZUMI, CarmenLook.LILO))
        assertEquals(CarmenLook.LILO, CarmenLook.shownStyle("", CarmenLook.LILO))
        assertEquals(CarmenLook.LILO, CarmenLook.shownStyle("", null))
    }

    @Test
    fun onlyAMiniMeInItsMaleSetIsAddressedAsMale() {
        assertTrue(CarmenLook.isMale(CarmenLook.MINIME) { MiniMeSet.MALE })
        assertFalse(CarmenLook.isMale(CarmenLook.MINIME) { MiniMeSet.FEMALE })
        assertFalse(CarmenLook.isMale(CarmenLook.ZUMI) { MiniMeSet.MALE })
        assertFalse(CarmenLook.isMale(CarmenLook.LILO) { MiniMeSet.MALE })
    }

    @Test
    fun anOrgDefaultBuiltInWithItsOwnPictureWinsOverItsStyle() {
        assertEquals(
            CarmenLook.ZUMI,
            CarmenLook.parseStyle(JSONArray("""[{"setting_value":{"style":"minime","builtin":"zumi"}}]""")),
        )
        assertEquals(
            CarmenLook.MINIME,
            CarmenLook.parseStyle(JSONArray("""[{"setting_value":{"style":"minime","builtin":"minime"}}]""")),
        )
    }
}
