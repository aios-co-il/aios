package co.il.aios.carmen

import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PersonaChoiceTest {

    @Test
    fun builtInPicksDrawTheirOwnLook() {
        assertEquals(CarmenLook.LILO, PersonaChoice.parse(JSONArray("""[{"persona_key":"lilo"}]""")).style)
        assertEquals(CarmenLook.ZUMI, PersonaChoice.parse(JSONArray("""[{"persona_key":"zumi"}]""")).style)
        assertEquals(CarmenLook.CHARACTER, PersonaChoice.parse(JSONArray("""[{"persona_key":"carmen"}]""")).style)
        assertEquals(CarmenLook.MINIME, PersonaChoice.parse(JSONArray("""[{"persona_key":"minime"}]""")).style)
    }

    @Test
    fun noPickOrACreatedCharacterLeavesTheOrganizationsLook() {
        assertNull(PersonaChoice.parse(JSONArray("[]")).style)
        assertNull(PersonaChoice.parse(JSONArray("""[{"persona_key":"custom:abc"}]""")).style)
    }

    @Test
    fun keepsTheUsersOwnNameOnly() {
        assertEquals("זומי", PersonaChoice.parse(JSONArray("""[{"persona_key":"carmen","custom_display_name":" זומי "}]""")).name)
        assertNull(PersonaChoice.parse(JSONArray("""[{"persona_key":"carmen","custom_display_name":null}]""")).name)
        assertNull(PersonaChoice.parse(JSONArray("""[{"persona_key":"carmen","custom_display_name":""}]""")).name)
    }
}
