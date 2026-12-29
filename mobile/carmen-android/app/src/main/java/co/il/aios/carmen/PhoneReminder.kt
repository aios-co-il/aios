package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject
import java.time.DateTimeException
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZonedDateTime

/** A reminder this phone rings for: [text] at [atMillis]. [id] is also its alarm and notification id. */
data class PhoneReminder(val id: Int, val text: String, val atMillis: Long) {

    companion object {
        /** Stored reminders; an unreadable value counts as none. */
        fun parse(stored: String?): List<PhoneReminder> = runCatching {
            val rows = JSONArray(stored ?: "[]")
            List(rows.length()) { index ->
                val row = rows.getJSONObject(index)
                PhoneReminder(row.getInt("id"), row.getString("text"), row.getLong("at"))
            }
        }.getOrDefault(emptyList())

        fun write(reminders: List<PhoneReminder>): String = JSONArray(
            reminders.map { JSONObject().put("id", it.id).put("text", it.text).put("at", it.atMillis) },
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
        val at = date.atTime(hour).atZone(now.zone)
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
