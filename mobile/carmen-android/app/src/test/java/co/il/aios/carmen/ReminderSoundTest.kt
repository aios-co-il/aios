package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ReminderSoundTest {

    @Test
    fun `a sound is found by the name the user said`() {
        assertEquals(ReminderSound.IRISH_WHISTLE, ReminderSound.named("חליל אירי"))
        assertEquals(ReminderSound.LOW_WHISTLE, ReminderSound.named(" חליל אירי נמוך "))
        assertEquals(ReminderSound.MARIMBA, ReminderSound.named("צליל מרימבה"))
        assertEquals(ReminderSound.IRISH_DANCE, ReminderSound.named("הצליל ריקוד אירי"))
    }

    @Test
    fun `part of a name is enough`() {
        assertEquals(ReminderSound.IRISH_WHISTLE, ReminderSound.named("חליל"))
        assertEquals(ReminderSound.PHONE, ReminderSound.named("טלפון"))
        assertEquals(ReminderSound.LOW_WHISTLE, ReminderSound.named("חליל נמוך"))
    }

    @Test
    fun `a sound is found by its number`() {
        assertEquals(ReminderSound.IRISH_WHISTLE, ReminderSound.named("1"))
        assertEquals(ReminderSound.LOW_WHISTLE, ReminderSound.named("צליל מספר שתיים"))
        assertEquals(ReminderSound.IRISH_DANCE, ReminderSound.named("מספר 3"))
        assertEquals(ReminderSound.HARP, ReminderSound.named("הרביעי"))
        assertEquals(ReminderSound.MARIMBA, ReminderSound.named("חמש"))
        assertNull(ReminderSound.named("9"))
        assertNull(ReminderSound.named("אחת או שתיים"))
    }

    @Test
    fun `the numbers follow the list, and the phone's own sound has none`() {
        assertEquals(listOf(1, 2, 3, 4, 5, null), ReminderSound.entries.map { it.number })
        assertEquals("3. ריקוד אירי", ReminderSound.IRISH_DANCE.title)
        assertEquals("צלצול הטלפון", ReminderSound.PHONE.title)
    }

    @Test
    fun `a name that is no sound is not guessed`() {
        assertNull(ReminderSound.named("תופים"))
        assertNull(ReminderSound.named("ל"))
        assertNull(ReminderSound.named(""))
    }

    @Test
    fun `zumi's own app starts with the Irish whistle and the others with the phone's sound`() {
        assertEquals(ReminderSound.IRISH_WHISTLE, ReminderSound.default("zumi"))
        assertEquals(ReminderSound.PHONE, ReminderSound.default(""))
    }
}
