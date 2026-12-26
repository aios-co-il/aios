package co.il.aios.carmen

import org.json.JSONObject

/**
 * Saves what the user asked to remember during a call to the memory that Carmen, the user's
 * projects and every later call read (`carmen-realtime-session`, `remember`).
 */
class SharedMemory(private val account: AiosAccount, private val log: EventLog) {

    /**
     * Blocking. Saves [words] for the call's [owner], also when the app has moved on to another
     * organization or user since. Returns the note for the voice model, or null when there is
     * nothing to tell it. Never throws.
     */
    fun save(words: String, owner: AiosAccount.Session): Note? {
        val answer = runCatching {
            // The request goes out with the session checked here, not with one read again later.
            val session = account.session()
            check(session.userId == owner.userId) { "another user signed in" }
            val body = JSONObject().put("tenant_id", owner.tenantId).put("remember", words)
            account.callFunction("carmen-realtime-session", body, session = session).use { response ->
                JSONObject(response.body?.string().orEmpty().ifEmpty { "{}" })
            }
        }.onFailure { log.record(EventLog.Event.ERROR, "Remember: ${it.message.orEmpty().take(160)}") }.getOrDefault(JSONObject())
        log.record(EventLog.Event.MEMORY_SAVED, "asked saved=${answer.optBoolean("saved")} ${answer.optString("reason")}".trim())
        return noteFor(answer)
    }

    /** What the voice model is told; [spoken] when she must say it now. */
    data class Note(val text: String, val spoken: Boolean)

    companion object {
        /** The note for the server's [answer]. A user without projects has no such memory: no note. */
        fun noteFor(answer: JSONObject): Note? = when {
            answer.optBoolean("saved") -> Note(
                "[הודעת מערכת, לא מהמשתמש] מה שהמשתמש ביקש לזכור נשמר בזיכרון. אם ישאל, אמרי ששמרת. אין צורך לומר זאת שוב.",
                spoken = false,
            )
            answer.optString("reason") == "no_projects" -> null
            else -> Note(
                "[הודעת מערכת, לא מהמשתמש] השמירה בזיכרון נכשלה. אמרי במשפט אחד שלא הצלחת לשמור, ושכדאי לומר את זה שוב עוד רגע.",
                spoken = true,
            )
        }
    }
}
