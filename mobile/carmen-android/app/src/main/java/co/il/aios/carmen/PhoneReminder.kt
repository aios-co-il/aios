package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject
import java.time.DateTimeException
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime

/**
 * A reminder this phone rings for: [text] at [atMillis]. [id] is also its alarm and notification id.
 * [sound] is the one asked for with this reminder; null rings with its [kind]'s sound. [origin] is
 * set on one that was not set on this phone ([WantedRing]).
 */
data class PhoneReminder(
    val id: Int,
    val text: String,
    val atMillis: Long,
    val kind: ReminderKind = ReminderKind.GENERAL,
    val sound: ReminderSound? = null,
    val origin: String? = null,
) {

    /** Asked for elsewhere, so it may have been cancelled or moved there since the last [RingSync]. */
    val isFromServer: Boolean get() = origin?.startsWith(WantedRing.SERVER) == true

    val isFromCalendar: Boolean get() = origin?.startsWith(WantedRing.MEETING) == true

    /** What the model hears when this is cancelled; a meeting's title stays on the phone. */
    val name: String get() = if (isFromCalendar) "התזכורת לפני הפגישה" else "התזכורת \"$text\""

    /** "29/12/2026 14:05: לקחת תרופה", as the model hears it and may pass it back to cancel. */
    fun line(zone: ZoneId): String = "${ReminderTime.spoken(Instant.ofEpochMilli(atMillis).atZone(zone))}: $text"

    companion object {
        /** Stored reminders; an unreadable value counts as none. */
        fun parse(stored: String?): List<PhoneReminder> = runCatching {
            val rows = JSONArray(stored ?: "[]")
            List(rows.length()) { index ->
                val row = rows.getJSONObject(index)
                PhoneReminder(
                    row.getInt("id"), row.getString("text"), row.getLong("at"),
                    ReminderKind.of(row.optString("kind")), ReminderSound.of(row.optString("sound")),
                    row.optString("origin").ifEmpty { null },
                )
            }
        }.getOrDefault(emptyList())

        /** The reminders whose [line] holds [words]; two that read the same count as one. */
        fun matching(reminders: List<PhoneReminder>, words: String, zone: ZoneId): List<PhoneReminder> =
            reminders.filter { it.line(zone).contains(words, ignoreCase = true) }.distinctBy { it.line(zone) }

        /**
         * The reminders as the model may see them. A ring from the calendar ([MeetingRings]) is only
         * counted: its meeting's name stays on the phone.
         */
        fun listed(reminders: List<PhoneReminder>, zone: ZoneId): String {
            val (meetings, own) = reminders.partition { it.isFromCalendar }
            val rest = if (meetings.isEmpty()) emptyList() else listOf("ועוד ${meetings.size} צלצולים לפני פגישות ביומן, לפי הכלל שנקבע.")
            return (own.map { it.line(zone) } + rest).joinToString("\n")
        }

        fun write(reminders: List<PhoneReminder>): String = JSONArray(
            reminders.map {
                // org.json leaves a null value out.
                JSONObject().put("id", it.id).put("text", it.text).put("at", it.atMillis)
                    .put("kind", it.kind.key).put("sound", it.sound?.key)
                    .put("origin", it.origin)
            },
        ).toString()
    }
}

/** When a reminder rings, from what the voice model passes. The model has no clock, so the phone's is used. */
object ReminderTime {

    sealed interface Answer {
        data class At(val time: ZonedDateTime) : Answer

        /** What is wrong, worded for the model. */
        data class Unclear(val reason: String) : Answer
    }

    /**
     * [minutes] from [now] when above 0, else [time] ("HH:mm") on [day]: "today", "tomorrow" or a
     * "yyyy-MM-dd" date; with no day, the next time that hour comes.
     */
    fun resolve(now: ZonedDateTime, minutes: Int, day: String, time: String): Answer {
        if (minutes > 0) return Answer.At(now.plusMinutes(minutes.toLong()))
        val hour = parse { LocalTime.parse(time.trim().padStart(TIME_LENGTH, '0')) }
            ?: return Answer.Unclear("חסרה שעה. שאלי את המשתמש מתי להזכיר.")
        val today = now.toLocalDate()
        val date = when (val named = day.trim().lowercase()) {
            "" -> if (hour > now.toLocalTime()) today else today.plusDays(1)
            "today" -> today
            "tomorrow" -> today.plusDays(1)
            else -> parse { LocalDate.parse(named) }
                ?: return Answer.Unclear("התאריך \"$day\" לא ברור. היום ${now.toLocalDate()}.")
        }
        // When the clock goes back an hour comes twice; the second one may still be ahead.
        val first = date.atTime(hour).atZone(now.zone)
        val at = if (first.isAfter(now)) first else first.withLaterOffsetAtOverlap()
        if (!at.isAfter(now)) {
            return Answer.Unclear("השעה ${spoken(at)} כבר עברה. עכשיו ${spoken(now)}.")
        }
        return Answer.At(at)
    }

    /** "29/12/2026 14:05", for the model to say back. */
    fun spoken(at: ZonedDateTime): String =
        "%02d/%02d/%d %02d:%02d".format(at.dayOfMonth, at.monthValue, at.year, at.hour, at.minute)

    private fun <T> parse(read: () -> T): T? = try {
        read()
    } catch (_: DateTimeException) {
        null
    }

    private const val TIME_LENGTH = 5
}
