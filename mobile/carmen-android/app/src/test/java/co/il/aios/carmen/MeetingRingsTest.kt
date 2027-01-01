package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MeetingRingsTest {
    private val now = 1_800_000_000_000L
    private val minute = 60_000L

    private fun meeting(title: String, inMinutes: Int, location: String = "", details: String = "") =
        CalendarMeeting(title.hashCode().toLong(), title, now + inMinutes * minute, location, details)

    private fun rule(
        before: Int = 5,
        meetings: MeetingRule.Meetings = MeetingRule.Meetings.ALL,
        title: String = "",
        sound: ReminderSound? = ReminderSound.IRISH_WHISTLE,
    ) = MeetingRule(before, meetings, title, sound)

    private val zoom = meeting("אקו", 60, location = "https://us02web.zoom.us/j/123")
    private val teams = meeting("צוות", 90, details = "Join: https://teams.microsoft.com/l/x")
    private val dentist = meeting("רופא שיניים", 120)

    private fun texts(vararg rules: MeetingRule) =
        MeetingRings.of(rules.toList(), listOf(zoom, teams, dentist), now).map { it.text }

    @Test
    fun `a zoom rule rings only before zoom meetings, with its sound and its minutes`() {
        val ring = MeetingRings.of(listOf(rule(meetings = MeetingRule.Meetings.ZOOM)), listOf(zoom, teams, dentist), now).single()
        assertEquals("בעוד 5 דקות: אקו", ring.text)
        assertEquals(zoom.beginMillis - 5 * minute, ring.atMillis)
        assertEquals(ReminderSound.IRISH_WHISTLE, ring.sound)
        assertEquals(ReminderKind.MEETING, ring.kind)
    }

    @Test
    fun `a video rule takes other call links, and a title narrows any rule`() {
        assertEquals(listOf("בעוד 5 דקות: אקו", "בעוד 5 דקות: צוות"), texts(rule(meetings = MeetingRule.Meetings.VIDEO)))
        assertEquals(listOf("בעוד 5 דקות: רופא שיניים"), texts(rule(title = "רופא")))
    }

    @Test
    fun `zoom is known by its link or its name`() {
        assertTrue(meeting("פגישה בזום", 5).isZoom)
        assertTrue(meeting("פגישה", 5, location = "Zoom").isZoom)
        assertTrue(meeting("פגישה", 5, details = "https://zoom.us/j/1").isZoom)
        assertFalse(meeting("הזומי של דני", 5).isZoom)
        assertFalse(teams.isZoom)
    }

    @Test
    fun `a meeting in two calendars or under two rules rings once, by the narrower rule`() {
        val rings = MeetingRings.of(
            listOf(rule(sound = null), rule(meetings = MeetingRule.Meetings.ZOOM, sound = ReminderSound.HARP)),
            listOf(zoom, zoom.copy(eventId = 7, details = "copy")), now,
        )
        assertEquals(listOf(ReminderSound.HARP), rings.map { it.sound })
    }

    @Test
    fun `a renamed meeting, or its copies in another order, keep the ring's identity`() {
        fun origin(vararg meetings: CalendarMeeting) = MeetingRings.of(listOf(rule()), meetings.toList(), now).single().origin
        val copy = zoom.copy(eventId = zoom.eventId + 1)
        assertEquals(origin(zoom), origin(zoom.copy(title = "אקו, עודכן")))
        assertEquals(origin(zoom, copy), origin(copy, zoom))
        assertFalse(origin(zoom) == origin(zoom.copy(beginMillis = zoom.beginMillis + minute)))
    }

    @Test
    fun `a moment that just passed still rings, an old or far one does not`() {
        fun count(inMinutes: Int, before: Int) = MeetingRings.of(listOf(rule(before)), listOf(meeting("א", inMinutes)), now).size
        assertEquals(1, count(inMinutes = 3, before = 5))
        assertEquals(1, count(inMinutes = 0, before = 0))
        assertEquals(0, count(inMinutes = 20, before = 30))
        assertEquals(0, count(inMinutes = 25 * 60, before = 5))
    }
}
