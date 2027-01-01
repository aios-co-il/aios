package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject

/** What the phone sends to `phone_ring_sync` and what comes back. */
object RingSyncWire {

    data class Phone(val deviceId: String, val calendarAllowed: Boolean, val soundsAllowed: Boolean)

    /** [rules] is kept as it came, so the phone can follow its calendar while offline. */
    data class Answer(val rings: List<WantedRing>, val rules: String)

    fun request(tenantId: String, phone: Phone, done: List<DoneRing>): JSONObject = JSONObject()
        .put("p_tenant_id", tenantId)
        .put("p_device_id", phone.deviceId)
        .put("p_app", BuildConfig.ASSISTANT_LOOK.ifEmpty { "aios" }.take(MAX_NAME))
        .put("p_app_version", BuildConfig.VERSION_NAME.take(MAX_NAME))
        .put("p_calendar_allowed", phone.calendarAllowed)
        .put("p_sounds_allowed", phone.soundsAllowed)
        .put(
            "p_done",
            JSONArray(
                done.filter { it.origin.startsWith(WantedRing.SERVER) }.takeLast(MAX_DONE).map {
                    JSONObject().put("id", it.origin.removePrefix(WantedRing.SERVER)).put("at", it.atMillis)
                },
            ),
        )

    fun parse(answer: String): Answer {
        val body = JSONObject(answer)
        val rows = body.getJSONArray("reminders")
        val rings = List(rows.length()) { index ->
            val row = rows.getJSONObject(index)
            WantedRing(
                WantedRing.SERVER + row.getString("id"), row.getString("text"), row.getLong("at"),
                ReminderKind.GENERAL, ReminderSound.of(row.optString("sound")),
            )
        }
        return Answer(rings, body.getJSONArray("rules").toString())
    }

    /** Stored rules; one this version doesn't know is skipped. */
    fun rules(stored: String?): List<MeetingRule> = runCatching {
        val rows = JSONArray(stored ?: "[]")
        List(rows.length()) { rows.getJSONObject(it) }.mapNotNull { row ->
            val meetings = MeetingRule.Meetings.of(row.optString("meetings")) ?: return@mapNotNull null
            MeetingRule(
                row.getInt("minutes_before"), meetings, row.optString("title_contains"),
                ReminderSound.of(row.optString("sound")),
            )
        }
    }.getOrDefault(emptyList())

    private const val MAX_NAME = 20
    private const val MAX_DONE = 200
}
