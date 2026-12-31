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

    /** Blocking. Runs [calls] in order; false when there is nothing to send back, so the turn is over. */
    fun run(calls: List<PhoneCall>): Boolean {
        val fits = calls.take(MAX_STEPS - steps.size)
        fits.forEach { call ->
            val args = runCatching { JSONObject(call.arguments) }.getOrElse { JSONObject() }
            val result = runTool(call.name, args)
            result.afterConversation?.let(afterAnswer::add)
            steps += Step(call, result.output)
        }
        return fits.isNotEmpty()
    }

    /** Starts what waited for the answer: a dialed call, or media that begins to play. */
    fun finish() {
        afterAnswer.forEach { it() }
        afterAnswer.clear()
    }

    /** What the user reads when the phone acted and the answer never came; null when it did nothing. */
    fun interrupted(): String? = if (steps.isEmpty()) null else INTERRUPTED

    companion object {
        private const val INTERRUPTED = "הטלפון כבר טיפל בחלק מהבקשה, אבל התשובה לא הגיעה. כדאי לבדוק מה נעשה לפני שמבקשים שוב."

        /** As many as the server reads (`MAX_SENT_STEPS` in `phone-turn/request.ts`). */
        const val MAX_STEPS = 12
    }
}
