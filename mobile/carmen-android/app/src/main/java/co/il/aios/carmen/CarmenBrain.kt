package co.il.aios.carmen

import okhttp3.OkHttpClient
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/** A server conversation and the organization it belongs to. */
data class OrgConversation(val tenantId: String, val id: String) {
    /** The conversation's id when the request is in its organization, else null (a new conversation). */
    fun idIn(tenant: String): String? = id.takeIf { tenant == tenantId }
}

/**
 * Carmen's full brain (`run-ai-agent`), called as the signed-in user — the same call the
 * Command Center's live voice makes for its `ask_carmen` tool, so tenant scoping and
 * per-user permissions are enforced server-side.
 */
class CarmenBrain(private val account: AiosAccount, conversation: OrgConversation? = null) {

    /**
     * The server conversation this session's questions went to, once the first answer arrives,
     * with the organization it is in: after the app moves to another organization it is never
     * sent again ([OrgConversation.idIn]). A chat kept on the phone starts from its earlier one.
     */
    @Volatile var conversation: OrgConversation? = conversation
        private set

    /** The last answer came from the phone's own tools, so the next message may continue it. */
    @Volatile private var phoneAnswered = false

    /** The question being answered now, so the chat's stop button can stop it. */
    @Volatile private var runId: String? = null

    /** The question the user stopped: the phone runs no more tools for it. */
    @Volatile private var stopped: String? = null

    /**
     * Blocking: streams the brain's answer and returns it as text. [history] is the earlier
     * typed conversation (role to text), sent like the web chat sends it. [onPartial] gets the
     * answer so far as it streams in (at most every [PARTIAL_EVERY_MS]), so a chat can show it live.
     * [pictures] are the user's uploaded pictures for this question (AIO-684). With [phone], a
     * typed question may use the phone's own tools ([TypedPhoneTurn]); the live call runs them itself.
     */
    fun ask(
        question: String,
        history: List<Pair<String, String>> = emptyList(),
        pictures: List<TurnPicture> = emptyList(),
        phone: PhoneActions? = null,
        onPartial: ((String) -> Unit)? = null,
    ): String {
        val text = ChatPictures.turnText(question, pictures.size)
        if (text.isBlank()) return "לא התקבלה שאלה."
        val session = runCatching { account.session() }.getOrElse { return "שגיאת התחברות למערכת." }
        if (pictures.any { !ChatPictures.inOwnFolder(session.userId, it.path) }) return PICTURES_OF_ANOTHER_ACCOUNT
        val run = java.util.UUID.randomUUID().toString().also { runId = it }
        val turn = phone?.let { TypedPhoneTurn(it.definitions(), phoneAnswered, it::run) }
        fun send(): BrainStream? {
            val conversationId = conversation?.idIn(session.tenantId)
            val body = requestBody(text, session.tenantId, conversationId, run, history, pictures, turn?.requestField())
            return stream(body, onPartial)?.also { sent ->
                sent.conversationId?.let { conversation = OrgConversation(session.tenantId, it) }
            }
        }
        return runCatching {
            var answered = send()
            while (answered != null && turn?.run(answered.phoneCalls) { stopped == run } == true) answered = send()
            phoneAnswered = answered?.phoneAnswered == true
            when {
                answered == null -> turn?.interrupted() ?: NO_ACCESS
                turn == null -> answered.answer()
                else -> turn.close(answered, stopped = stopped == run)
            }
        }.getOrElse { turn?.interrupted() ?: "$NO_ACCESS ${it.message.orEmpty().take(120)}".trim() }
            .also { runId = null }
    }

    /** Sends one request and reads its whole answer; null when the server refused it. */
    private fun stream(body: JSONObject, onPartial: ((String) -> Unit)?): BrainStream? =
        account.callFunction("run-ai-agent", body, streamingHttp).use { response ->
            val source = response.body?.source()
            if (!response.isSuccessful || source == null) return null
            val stream = BrainStream()
            var lastPartialAt = 0L
            while (!source.exhausted()) {
                val grew = stream.accept(source.readUtf8Line() ?: break)
                val now = System.currentTimeMillis()
                if (grew && onPartial != null && now - lastPartialAt >= PARTIAL_EVERY_MS) {
                    lastPartialAt = now
                    onPartial(stream.partial())
                }
            }
            stream
        }

    /**
     * Blocking. Stops the answer in progress: the brain stops before its next step and says what
     * it already did (`carmen_run_cancellations`). False when nothing runs or the stop failed.
     */
    fun stop(): Boolean {
        val running = runId ?: return false
        stopped = running
        return runCatching {
            account.restWrite(
                "POST",
                "carmen_run_cancellations",
                JSONObject().put("run_id", running).put("tenant_id", account.session().tenantId),
                prefer = "return=minimal",
            )
            true
        }.getOrDefault(false)
    }

    companion object {
        /**
         * The `run-ai-agent` body field that asks the server to run the brain the user stored
         * (AIO-657). The server's name for it is `USE_BRAIN_PICK` in
         * `supabase/functions/_shared/carmen/brain-engine/stored-pick.ts`. The test that fails
         * when the two names drift, and that file in the Android workflow's paths, are AIO-662.
         */
        const val USE_BRAIN_PICK = "use_brain_pick"
        private const val MAX_HISTORY = 24
        private const val NO_ACCESS = "לא הצלחתי לגשת למערכת כרגע."
        private const val PARTIAL_EVERY_MS = 80L

        /** The answer when the pictures were uploaded by an account other than the one signed in now. */
        const val PICTURES_OF_ANOTHER_ACCOUNT = "התמונות הועלו מחשבון אחר. צרפו אותן שוב."

        /**
         * The `run-ai-agent` body for one question. It names no brain: with [USE_BRAIN_PICK] the
         * server runs the one the user picked on the web when they may use it, else the default.
         * [pictures] go as the site's `attachments` field, paths only, and only when there are some.
         * [phone] is the phone's own tools and what they did for this question ([TypedPhoneTurn]).
         */
        fun requestBody(
            question: String,
            tenantId: String,
            conversationId: String?,
            runId: String,
            history: List<Pair<String, String>>,
            pictures: List<TurnPicture> = emptyList(),
            phone: JSONObject? = null,
        ): JSONObject = JSONObject()
            .put("command_text", question)
            .put("tenant_id", tenantId)
            .put("surface", "internal_chat")
            .put("stream", true)
            .put(USE_BRAIN_PICK, true)
            .put("conversation_id", conversationId ?: JSONObject.NULL)
            .put("run_id", runId)
            .put(
                "conversation_history",
                JSONArray(history.takeLast(MAX_HISTORY).map { (role, content) -> JSONObject().put("role", role).put("content", content) }),
            )
            .apply { if (pictures.isNotEmpty()) put(ChatPictures.FIELD, ChatPictures.attachments(pictures)) }
            .apply { phone?.let { put("phone", it) } }

        // Long tool runs stream for minutes; the SSE stream keeps the connection alive.
        private val streamingHttp: OkHttpClient = OkHttpClient.Builder()
            .readTimeout(120, TimeUnit.SECONDS)
            .callTimeout(180, TimeUnit.SECONDS)
            .build()
    }
}

/** Parses `run-ai-agent` server-sent events (`data: {...}` lines) into one answer. */
class BrainStream {
    private val tokens = StringBuilder()
    private var status = ""
    private var error: String? = null
    private var done = false

    /** The answer ended in an error, was cut before the server's `done`, or said nothing. */
    val failed: Boolean get() = !done || error != null || (tokens.isEmpty() && handOff == null)

    /** The hand-off line in the app's own words once the server said a Claude has the message. */
    private var handOff: String? = null
    var conversationId: String? = null
        private set

    /** What the server asks the phone to do before it answers ([TypedPhoneTurn]). */
    var phoneCalls: List<PhoneCall> = emptyList()
        private set

    /** The answer is about the phone's own tools. */
    var phoneAnswered = false
        private set

    /** Reads one stream line; true when it changed what a chat should show (text or progress). */
    fun accept(line: String): Boolean {
        if (!line.startsWith("data: ")) return false
        val payload = line.removePrefix("data: ")
        if (payload == "[DONE]") return false
        val event = runCatching { JSONObject(payload) }.getOrNull() ?: return false
        when (event.optString("type")) {
            // HandOffEvent (hand-off-line.ts): the words that come with it are for older apps.
            "handoff" -> event.text("label")?.let { handOff = ChatHandOff.line(it, own = event.optBoolean("own")) }
            "token" -> {
                tokens.append(event.optString("content"))
                return true
            }
            "status" -> {
                status = event.optString("content").trim()
                return status.isNotEmpty()
            }
            // Tool names are internal: progress is shown in plain words.
            "tool_call" -> {
                status = "בודקת במערכת…"
                return true
            }
            "conversation_id" -> event.optString("id").takeIf { it.isNotEmpty() }?.let { conversationId = it }
            "phone_calls" -> phoneCalls = event.optJSONArray("calls").orEmpty()
                .map { PhoneCall(it.optString("name"), it.optString("arguments")) }
            "phone_answer" -> phoneAnswered = true
            // The function answers 200 and reports failures inside the stream.
            "error" -> error = event.optString("message").ifEmpty { event.optString("error", "שגיאה במערכת") }
            "done" -> {
                done = true
                if (!event.optBoolean("success", true) && error == null) error = "הפעולה נכשלה"
            }
        }
        return false
    }

    /** What to show while it streams: the answer so far, else the latest progress line; nothing once a Claude has it. */
    fun partial(): String = if (handOff != null) "" else tokens.toString().trim().ifEmpty { status }

    /** The whole answer, or the line [ChatHandOff] reads when a Claude answers later. */
    fun answer(): String {
        handOff?.let { return it }
        val text = tokens.toString().trim()
        val failure = error?.take(200)
        return when {
            failure == null -> text.ifEmpty { "לא נמצאה תשובה." }
            text.isEmpty() -> "נתקלתי בשגיאה במערכת: $failure"
            else -> "$text\n(שים לב: הפעולה נקטעה בשגיאה: $failure)"
        }
    }

    private fun JSONArray?.orEmpty(): List<JSONObject> = this?.let { all -> (0 until all.length()).mapNotNull { index -> all.optJSONObject(index) } }.orEmpty()
}
