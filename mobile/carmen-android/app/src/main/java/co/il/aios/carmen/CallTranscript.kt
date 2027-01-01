package co.il.aios.carmen

import org.json.JSONObject
import java.io.IOException

/** Why a call has no text, for the screen to say; [serverText] is what the server asks to show as it is. */
class CallTranscriptRefused(val reason: Reason, val serverText: String? = null) : IOException(reason.name) {
    enum class Reason { DAILY_LIMIT, MISSING_KEY, FAILED }
}

/**
 * What `transcribe-phone-call` gets and answers. The function reads a call from the user's own
 * app folder, removes it and keeps no row, so the call never joins the recordings tab.
 */
object CallTranscript {
    const val FUNCTION = "transcribe-phone-call"

    /** Marks the file as a call the function may read and remove (`CALL_FILE` in its `handler.ts`). */
    const val FILE_PREFIX = "call-"

    fun body(tenantId: String, path: String): JSONObject = JSONObject().put("tenant_id", tenantId).put("path", path)

    /** The text in the function's answer; throws [CallTranscriptRefused] when there is none. */
    fun parse(code: Int, answer: String): String {
        val reply = runCatching { JSONObject(answer) }.getOrDefault(JSONObject())
        val text = if (reply.isNull("text")) "" else reply.optString("text").trim()
        if (code == 200 && text.isNotEmpty()) return text
        throw when (reply.optString("error")) {
            "daily_limit_reached" -> CallTranscriptRefused(CallTranscriptRefused.Reason.DAILY_LIMIT)
            "org_key_missing" ->
                CallTranscriptRefused(CallTranscriptRefused.Reason.MISSING_KEY, reply.optString("message").ifBlank { null })
            else -> CallTranscriptRefused(CallTranscriptRefused.Reason.FAILED)
        }
    }
}
