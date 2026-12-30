package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Test

class AppNamesTest {
    private val phone = listOf("Waze", "WhatsApp", "WhatsApp Business", "Google Maps", "בנק הפועלים", "מצלמה")

    @Test
    fun `the same name wins over longer ones`() {
        assertEquals(listOf("WhatsApp"), AppNames.matching(phone, "whatsapp"))
        assertEquals(listOf("WhatsApp"), AppNames.matching(phone, "Whats App"))
    }

    @Test
    fun `part of a name is enough`() {
        assertEquals(listOf("Google Maps"), AppNames.matching(phone, "maps"))
        assertEquals(listOf("בנק הפועלים"), AppNames.matching(phone, "הפועלים"))
    }

    @Test
    fun `several that fit are all returned, and none for a name that is not there`() {
        assertEquals(listOf("WhatsApp", "WhatsApp Business"), AppNames.matching(phone, "whats"))
        assertEquals(emptyList<String>(), AppNames.matching(phone, "Spotify"))
        assertEquals(emptyList<String>(), AppNames.matching(phone, " - "))
    }
}
