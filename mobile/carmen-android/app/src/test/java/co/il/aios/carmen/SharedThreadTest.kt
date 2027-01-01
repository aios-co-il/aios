package co.il.aios.carmen

import co.il.aios.carmen.CarmenChat.Message
import co.il.aios.carmen.CarmenChat.Role.CARMEN
import co.il.aios.carmen.CarmenChat.Role.USER
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant
import java.time.ZoneOffset

class SharedThreadTest {

    private val now = 10 * DAY

    private fun said(text: String, at: Long, surface: Surface = Surface.WHATSAPP) =
        Message(USER, text, surface = surface, at = at, typedHere = false)

    @Test
    fun `reads the rows oldest first with where each was said`() {
        val messages = SharedThread.parse(
            """[{"id":"b","surface":"call","role":"assistant","content":" תשובה ","created_at":"2027-01-01T06:31:00.5+00:00"},
               {"id":"a","surface":"whatsapp","role":"user","content":"שאלה","created_at":"2027-01-01T06:30:00+00:00"}]""",
        )

        assertEquals(listOf("שאלה", "תשובה"), messages.map { it.text })
        assertEquals(listOf(Surface.WHATSAPP, Surface.CALL), messages.map { it.surface })
        assertEquals(Instant.parse("2027-01-01T06:30:00Z").toEpochMilli(), messages[0].at)
        assertFalse(messages.any { it.typedHere })
    }

    @Test
    fun `a message the phone and the server both have shows once and stays the phone's`() {
        val server = listOf(said("כן", now - 9_000), said("כן", now - 2_000, Surface.APP))
        val local = listOf(Message(USER, "כן", at = now - 3_000))

        val merged = SharedThread.merge(server, local, now)

        assertEquals(2, merged.size)
        assertEquals(listOf(false, true), merged.map { it.typedHere })
    }

    @Test
    fun `a message the server does not have yet stays in its place, an old one goes`() {
        val server = listOf(said("א", now - 9_000), said("ג", now - 1_000))
        val local = listOf(Message(USER, "ישן"), Message(USER, "ב", at = now - 5_000))

        assertEquals(listOf("א", "ב", "ג"), SharedThread.merge(server, local, now).map { it.text })
    }

    @Test
    fun `messages above the server's page stay, and an empty page changes nothing`() {
        val before = listOf(said("א", now - 9_000), said("ב", now - 8_000))

        val merged = SharedThread.merge(listOf(said("ב", now - 8_000), said("ג", now)), before, now)

        assertEquals(listOf("א", "ב", "ג"), merged.map { it.text })
        assertEquals(before, SharedThread.merge(emptyList(), before, now))
        assertEquals(merged, SharedThread.merge(listOf(said("ב", now - 8_000), said("ג", now)), merged, now))
    }

    @Test
    fun `what was said elsewhere is not sent as this conversation's history`() {
        val chat = ChatThread(null)
        chat.messages += listOf(said("בוואטסאפ", 1), Message(CARMEN, "כאן", at = 2))

        assertEquals(listOf("assistant" to "כאן"), chat.history())
    }

    @Test
    fun `an answer the thread already brought is known`() {
        val chat = ChatThread(null)
        chat.messages += Message(CARMEN, "נקבע", surface = Surface.APP, typedHere = false)

        assertTrue(chat.hasFromServer("נקבע "))
        assertFalse(chat.hasFromServer("אחר"))
    }

    @Test
    fun `a mark shows when the place changes or after a long pause`() {
        val first = said("א", now)

        assertEquals(Surface.WHATSAPP, SharedThread.markOf(null, first))
        assertNull(SharedThread.markOf(first, said("ב", now + 60_000)))
        assertEquals(Surface.WHATSAPP, SharedThread.markOf(first, said("ב", now + 4 * 60 * 60_000L)))
        assertEquals(Surface.APP, SharedThread.markOf(first, Message(USER, "כאן", at = now)))
        assertNull(SharedThread.markOf(null, Message(USER, "כאן", at = now)))
        assertEquals(Surface.CALL, SharedThread.markOf(null, Message(USER, "בשיחה", callStart = true, inCall = true)))
    }

    @Test
    fun `the server's copy of a typed message looks the same`() {
        assertTrue(SharedThread.looksSame(Message(USER, "א", at = 1), said("א", 2, Surface.APP)))
        assertFalse(SharedThread.looksSame(Message(USER, "א", at = 1), said("א", 1)))
    }

    @Test
    fun `the time has a date on another day`() {
        val at = Instant.parse("2027-01-01T06:05:00Z").toEpochMilli()

        assertEquals("06:05", SharedThread.timeOf(at, at + 60_000, ZoneOffset.UTC))
        assertEquals("1.1 06:05", SharedThread.timeOf(at, at + DAY, ZoneOffset.UTC))
        assertEquals("", SharedThread.timeOf(0, at, ZoneOffset.UTC))
    }

    private companion object {
        const val DAY = 24 * 60 * 60_000L
    }
}
