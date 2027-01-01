package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CallRecordingsTest {
    private fun audio(id: Long, name: String, folder: String) = PhoneAudio(id, name, folder, addedAt = id)

    private val files = listOf(
        audio(1, "Call recording Dana Levi_261228_101500.m4a", "Recordings/Call/"),
        audio(2, "שיחה עם יוסי_261229_090000.m4a", "Recordings/Call/"),
        audio(3, "Voice 001.m4a", "Recordings/Voice Recorder/"),
        audio(4, "Call Me Maybe.mp3", "Music/"),
    )

    @Test
    fun `the newest call recording wins over newer music and voice notes`() {
        assertEquals(2L, CallRecordings.latest(files)?.id)
    }

    @Test
    fun `a call with someone is found by the file's name`() {
        assertEquals(1L, CallRecordings.latest(files, "dana levi")?.id)
        assertNull(CallRecordings.latest(files, "משה"))
    }

    @Test
    fun `other phones' call folders count, and a phone with none has no recording`() {
        assertEquals(5L, CallRecordings.latest(files + audio(5, "052-0000000.mp3", "MIUI/sound_recorder/call_rec/"))?.id)
        assertNull(CallRecordings.latest(files.takeLast(2)))
    }

    @Test
    fun `only calls older than 30 days are old, the oldest first`() {
        val day = 24L * 60 * 60
        fun saved(id: Long, daysAgo: Long, folder: String = "Recordings/Call/") =
            StoredFile(id, "$id.m4a", folder, size = 10, addedAt = 100 * day - daysAgo * day)
        val audio = listOf(saved(1, 31), saved(2, 29), saved(3, 90), saved(4, 90, "Music/"))
        assertEquals(listOf(3L, 1L), CallRecordings.old(audio, now = 100 * day).map { it.id })
    }

    @Test
    fun `an Israeli number is written the way WhatsApp keeps it`() {
        assertEquals("972520000000", PhoneNumber.international("052-000 0000"))
        assertEquals("972520000000", PhoneNumber.international("+972 52 000 0000"))
        assertEquals("442070000000", PhoneNumber.international("0044 20 7000 0000"))
    }
}
