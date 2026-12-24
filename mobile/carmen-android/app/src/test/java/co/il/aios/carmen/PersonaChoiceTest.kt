package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PersonaChoiceTest {

    @Test
    fun builtInPicksDrawTheirOwnLook() {
        assertEquals(CarmenLook.LILO, PersonaChoice.parse("""[{"persona_key":"lilo"}]""").style)
        assertEquals(CarmenLook.ZUMI, PersonaChoice.parse("""[{"persona_key":"zumi"}]""").style)
        assertEquals(CarmenLook.CHARACTER, PersonaChoice.parse("""[{"persona_key":"carmen"}]""").style)
        assertEquals(CarmenLook.MINIME, PersonaChoice.parse("""[{"persona_key":"minime"}]""").style)
    }

    @Test
    fun noPickOrACreatedCharacterLeavesTheOrganizationsLook() {
        assertNull(PersonaChoice.parse("[]").style)
        assertNull(PersonaChoice.parse("").style)
        assertNull(PersonaChoice.parse("""[{"persona_key":"custom:abc"}]""").style)
    }

    @Test
    fun keepsTheUsersOwnNameOnly() {
        assertEquals("זומי", PersonaChoice.parse("""[{"persona_key":"carmen","custom_display_name":" זומי "}]""").name)
        assertNull(PersonaChoice.parse("""[{"persona_key":"carmen","custom_display_name":null}]""").name)
        assertNull(PersonaChoice.parse("""[{"persona_key":"carmen","custom_display_name":""}]""").name)
    }
}
