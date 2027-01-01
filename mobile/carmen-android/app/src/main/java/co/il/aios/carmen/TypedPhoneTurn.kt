package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject

/** A phone tool the server asked for (`phone_calls` in `run-ai-agent/phone-turn/turn.ts`). */
data class PhoneCall(val name: String, val arguments: String)

/**
 * One typed message that may use the phone's own tools. The server picks a tool, [run] runs it
 * here, and the message goes again with [requestField], which tells what was already done, until
 * the answer comes. [followUp]: the chat's last answer came this way, so "כן" may continue it.
 */
class TypedPhoneTurn(
    private val definitions: List<JSONObject>,
    private val followUp: Boolean,
    private val runTool: (String, JSONObject) -> PhoneTools.Result,
) {
    private data class Step(val call: PhoneCall, val output: String)

    private val steps = mutableListOf<Step>()
    private val afterAnswer = mutableListOf<() -> Unit>()

    /** The request's `phone` field (`phone-turn/request.ts`). */
    fun requestField(): JSONObject = JSONObject()
        .put("follow_up", followUp)
        .put(
            "tools",
            JSONArray(
                definitions.map { tool ->
                    JSONObject().put("name", tool.getString("name")).put("description", tool.getString("description"))
                        .put("parameters", tool.getJSONObject("parameters"))
                },
            ),
        )
        .put(
            "steps",
            JSONArray(
                steps.map { (call, output) ->
                    JSONObject().put("name", call.name).put("arguments", call.arguments).put("output", output)
                },
            ),
        )

    /**
     * Blocking. Runs [calls] in order, until the user stops the question ([stopped]); false when
     * there is nothing to send back, so the turn is over.
     */
    fun run(calls: List<PhoneCall>, stopped: () -> Boolean = { false }): Boolean {
        val fits = calls.take(MAX_STEPS - steps.size)
        for (call in fits) {
            if (stopped()) return false
            val args = runCatching { JSONObject(call.arguments) }.getOrElse { JSONObject() }
            val result = runTool(call.name, args)
            result.afterConversation?.let(afterAnswer::add)
            steps += Step(call, result.output)
        }
        return fits.isNotEmpty() && !stopped()
    }

    /**
     * Ends the turn with what the user reads. What waited for the answer (a dialed call, media that
     * begins to play) starts only with a whole answer that nobody stopped.
     */
    fun close(answered: BrainStream, stopped: Boolean): String {
        val waiting = afterAnswer.toList()
        afterAnswer.clear()
        return when {
            stopped && (waiting.isNotEmpty() || answered.phoneCalls.isNotEmpty()) -> if (steps.isEmpty()) STOPPED else STOPPED_PARTWAY
            answered.failed && waiting.isNotEmpty() -> INTERRUPTED
            else -> {
                waiting.forEach { it() }
                answered.answer()
            }
        }
    }

    /** What the user reads when the phone acted and the answer never came; null when it did nothing. */
    fun interrupted(): String? = if (steps.isEmpty()) null else INTERRUPTED

    companion object {
        private const val INTERRUPTED = "הטלפון כבר טיפל בחלק מהבקשה, אבל התשובה לא הגיעה. כדאי לבדוק מה נעשה לפני שמבקשים שוב."

        private const val STOPPED = "עצרתי."
        private const val STOPPED_PARTWAY = "עצרתי. חלק מהבקשה כבר נעשה בטלפון, ומה שעוד לא התחיל לא יקרה."

        /** As many as the server reads (`MAX_SENT_STEPS` in `phone-turn/request.ts`). */
        const val MAX_STEPS = 12
    }
}
