package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject

/**
 * A ring this phone should have that was not set on it: asked for elsewhere (WhatsApp, the site) or
 * due before a meeting in its calendar. [origin] names it across syncs.
 */
data class WantedRing(
    val origin: String,
    val text: String,
    val atMillis: Long,
    val kind: ReminderKind,
    val sound: ReminderSound?,
) {
    /** Whether [reminder] is already this ring, as it should be now. */
    fun isSetAs(reminder: PhoneReminder): Boolean =
        reminder.origin == origin && reminder.text == text && reminder.atMillis == atMillis &&
            reminder.kind == kind && reminder.sound == sound

    companion object {
        /** A ring the server holds; the rest of its origin is the server's id. */
        const val SERVER = "ring:"

        /** A ring this phone found in its own calendar ([MeetingRings]). */
        const val MEETING = "meeting:"
    }
}

/** A wanted ring that rang or was cancelled on this phone, at the time it had: it must not come back. */
data class DoneRing(val origin: String, val atMillis: Long) {

    companion object {
        fun parse(stored: String?): List<DoneRing> = runCatching {
            val rows = JSONArray(stored ?: "[]")
            List(rows.length()) { index ->
                rows.getJSONObject(index).let { DoneRing(it.getString("origin"), it.getLong("at")) }
            }
        }.getOrDefault(emptyList())

        fun write(done: List<DoneRing>): String =
            JSONArray(done.map { JSONObject().put("origin", it.origin).put("at", it.atMillis) }).toString()
    }
}

/** What to change on the phone so that its rings from [source] are exactly the wanted ones. */
data class RingChanges(val remove: List<PhoneReminder>, val add: List<WantedRing>) {

    companion object {
        /**
         * [current] holds every reminder of the phone; those without an origin, or from another
         * source, are left alone. A ring already [done] for its time or a later one is not wanted.
         */
        fun between(
            current: List<PhoneReminder>,
            wanted: List<WantedRing>,
            done: List<DoneRing>,
            source: String,
        ): RingChanges {
            val open = wanted.filter { ring -> done.none { it.origin == ring.origin && it.atMillis >= ring.atMillis } }
            val fetched = current.filter { it.origin?.startsWith(source) == true }
            return RingChanges(
                remove = fetched.filter { reminder -> open.none { it.isSetAs(reminder) } },
                add = open.filter { ring -> fetched.none(ring::isSetAs) },
            )
        }
    }
}
