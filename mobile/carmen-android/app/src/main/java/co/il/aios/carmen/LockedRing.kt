package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject

/**
 * A reminder as a phone may know it after a restart, before its first unlock: when to ring and with
 * which sound. It lies in storage that is open before the unlock, so the reminder's text is not in it.
 */
data class LockedRing(val id: Int, val atMillis: Long, val sound: ReminderSound) {

    companion object {
        /** Stored rings; an unreadable value counts as none, and a sound this version doesn't know is the phone's own. */
        fun parse(stored: String?): List<LockedRing> = runCatching {
            val rows = JSONArray(stored ?: "[]")
            List(rows.length()) { index ->
                rows.getJSONObject(index).let {
                    LockedRing(it.getInt("id"), it.getLong("at"), ReminderSound.of(it.optString("sound")) ?: ReminderSound.PHONE)
                }
            }
        }.getOrDefault(emptyList())

        /** Those of [rings] not yet in [rang], so a second restart before the unlock doesn't repeat one. */
        fun waiting(rings: List<LockedRing>, rang: Set<String>): List<LockedRing> = rings.filter { it.id.toString() !in rang }

        fun write(rings: List<LockedRing>): String =
            JSONArray(rings.map { JSONObject().put("id", it.id).put("at", it.atMillis).put("sound", it.sound.key) }).toString()
    }
}
