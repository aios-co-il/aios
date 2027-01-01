package co.il.aios.carmen

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class RingChangesTest {
    private val wanted = WantedRing("ring:a", "להתקשר לאמא", 1_000L, ReminderKind.GENERAL, ReminderSound.IRISH_DANCE)
    private val own = PhoneReminder(1_000, "נקבעה בטלפון", 5_000L)
    private val meeting = PhoneReminder(1_001, "בעוד 5 דקות: אקו", 6_000L, ReminderKind.MEETING, null, "meeting:1:5:אקו")

    private fun set(ring: WantedRing, id: Int = 1_002) = PhoneReminder(id, ring.text, ring.atMillis, ring.kind, ring.sound, ring.origin)

    private fun changes(current: List<PhoneReminder>, wanted: List<WantedRing>, done: List<DoneRing> = emptyList()) =
        RingChanges.between(current, wanted, done, WantedRing.SERVER)

    @Test
    fun `a new ring is set and a ring already set is left alone`() {
        assertEquals(RingChanges(emptyList(), listOf(wanted)), changes(listOf(own, meeting), listOf(wanted)))
        assertEquals(RingChanges(emptyList(), emptyList()), changes(listOf(own, set(wanted)), listOf(wanted)))
    }

    @Test
    fun `a cancelled ring is taken off, the phone's own reminders and the meetings stay`() {
        assertEquals(RingChanges(listOf(set(wanted)), emptyList()), changes(listOf(own, meeting, set(wanted)), emptyList()))
    }

    @Test
    fun `only a ring asked for elsewhere is checked with the server before it sounds`() {
        assertEquals(listOf(set(wanted)), listOf(own, meeting, set(wanted)).filter { it.isFromServer })
    }

    @Test
    fun `a ring with a new time or sound is set again`() {
        val moved = wanted.copy(atMillis = 2_000L, sound = ReminderSound.HARP)
        assertEquals(RingChanges(listOf(set(wanted)), listOf(moved)), changes(listOf(set(wanted)), listOf(moved)))
    }

    @Test
    fun `a ring that rang does not come back, unless its time moved later`() {
        val done = listOf(DoneRing("ring:a", 1_000L))
        assertTrue(changes(emptyList(), listOf(wanted), done).add.isEmpty())
        assertEquals(1, changes(emptyList(), listOf(wanted.copy(atMillis = 2_000L)), done).add.size)
    }

    @Test
    fun `origins and finished rings survive being stored`() {
        assertEquals(listOf(own, meeting), PhoneReminder.parse(PhoneReminder.write(listOf(own, meeting))))
        val done = listOf(DoneRing("ring:a", 1_000L))
        assertEquals(done, DoneRing.parse(DoneRing.write(done)))
    }

    @Test
    fun `the server's answer becomes rings and rules`() {
        val answer = RingSyncWire.parse(
            """{"reminders":[{"id":"a","text":"להתקשר לאמא","sound":"irish_dance","at":1000}],
               "rules":[{"id":"r","minutes_before":5,"meetings":"zoom","title_contains":"","sound":null},
                        {"id":"n","minutes_before":5,"meetings":"new_kind","title_contains":""}]}""",
        )
        assertEquals(listOf(wanted), answer.rings)
        assertEquals(listOf(MeetingRule(5, MeetingRule.Meetings.ZOOM, "", null)), RingSyncWire.rules(answer.rules))
    }

    @Test
    fun `only the server's rings are reported as done`() {
        val done = listOf(DoneRing("ring:a", 1_000L), DoneRing("meeting:1:5:אקו", 2_000L))
        val body = RingSyncWire.request("t1", RingSyncWire.Phone("device", calendarAllowed = true, soundsAllowed = false), done)
        assertEquals("t1", body.getString("p_tenant_id"))
        assertEquals(1, body.getJSONArray("p_done").length())
        val row: JSONObject = body.getJSONArray("p_done").getJSONObject(0)
        assertEquals("a", row.getString("id"))
        assertEquals(1_000L, row.getLong("at"))
    }
}
