package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.ZoneId
import java.time.ZonedDateTime

class PhoneReminderTest {
    private val now = ZonedDateTime.of(2026, 12, 29, 14, 0, 0, 0, ZoneId.of("Asia/Jerusalem"))

    private fun at(minutes: Int = 0, day: String = "", time: String = ""): String =
        when (val answer = ReminderTime.resolve(now, minutes, day, time)) {
            is ReminderTime.Answer.At -> ReminderTime.spoken(answer.time)
            is ReminderTime.Answer.Unclear -> "unclear: ${answer.reason}"
        }

    @Test
    fun `minutes count from the phone's clock`() {
        assertEquals("29/12/2026 14:45", at(minutes = 45))
    }

    @Test
    fun `an hour with no day is the next time it comes`() {
        assertEquals("29/12/2026 16:30", at(time = "16:30"))
        assertEquals("30/12/2026 09:05", at(time = "9:05"))
    }

    @Test
    fun `a day is a word or a date`() {
        assertEquals("30/12/2026 16:30", at(day = "tomorrow", time = "16:30"))
        assertEquals("03/01/2027 08:00", at(day = "2027-01-03", time = "08:00"))
    }

    @Test
    fun `a time that passed or cannot be read is not set`() {
        assertTrue(at(day = "today", time = "13:00").contains("29/12/2026 14:00"))
        assertTrue(at(day = "2026-02-30", time = "13:00").startsWith("unclear"))
        assertTrue(at(day = "tomorrow").startsWith("unclear"))
        assertTrue(at(time = "בערב").startsWith("unclear"))
    }

    @Test
    fun `the list the model sees counts calendar rings and never names their meetings`() {
        val own = PhoneReminder(1, "לקחת תרופה", now.toInstant().toEpochMilli())
        val meeting = own.copy(id = 2, text = "בעוד 5 דקות: ראיון סודי", origin = "${WantedRing.MEETING}1:5:7")

        assertEquals(
            "29/12/2026 14:00: לקחת תרופה\nועוד 1 צלצולים לפני פגישות ביומן, לפי הכלל שנקבע.",
            PhoneReminder.listed(listOf(own, meeting), now.zone),
        )
        assertEquals("29/12/2026 14:00: לקחת תרופה", PhoneReminder.listed(listOf(own), now.zone))
        assertEquals("התזכורת לפני הפגישה", meeting.name)
        assertEquals("התזכורת \"לקחת תרופה\"", own.name)
    }

    @Test
    fun `an hour that comes twice when the clock goes back is the one still ahead`() {
        val betweenTheTwo = ZonedDateTime.parse("2027-10-31T01:30+02:00[Asia/Jerusalem]")

        val answer = ReminderTime.resolve(betweenTheTwo, 0, "today", "01:45")

        assertEquals(ReminderTime.Answer.At(betweenTheTwo.plusMinutes(15)), answer)
    }

    @Test
    fun `reminders with the same text are told apart by their time`() {
        val morning = PhoneReminder(1_000, "לקחת תרופה", now.plusHours(1).toInstant().toEpochMilli())
        val evening = PhoneReminder(1_001, "לקחת תרופה", now.plusHours(6).toInstant().toEpochMilli())
        val both = listOf(morning, evening)

        assertEquals(both, PhoneReminder.matching(both, "תרופה", now.zone))
        assertEquals(listOf(evening), PhoneReminder.matching(both, "29/12/2026 20:00: לקחת תרופה", now.zone))
        assertEquals(listOf(morning), PhoneReminder.matching(listOf(morning, morning.copy(id = 1_002)), "תרופה", now.zone))
    }

    @Test
    fun `stored reminders are read back, and a broken list counts as none`() {
        val reminders = listOf(PhoneReminder(1_000, "פגישה \"חשובה\"", 5L), PhoneReminder(1_001, "להתקשר", 9L, ReminderKind.MEETING, ReminderSound.HARP))

        assertEquals(reminders, PhoneReminder.parse(PhoneReminder.write(reminders)))
        assertEquals(emptyList<PhoneReminder>(), PhoneReminder.parse("{"))
        assertEquals(emptyList<PhoneReminder>(), PhoneReminder.parse(null))
    }

    @Test
    fun `a stored kind or sound this version does not know rings as a plain reminder`() {
        val stored = """[{"id":1000,"text":"להתקשר","at":9,"kind":"birthday","sound":"drums"}]"""

        assertEquals(listOf(PhoneReminder(1_000, "להתקשר", 9L)), PhoneReminder.parse(stored))
    }
}
