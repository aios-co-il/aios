package co.il.aios.carmen

import android.content.Context
import android.util.Base64
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import kotlin.concurrent.thread

/**
 * Live voice conversation with Carmen after the wake word. It opens the same OpenAI Realtime
 * session as the Command Center (`carmen-realtime-session` mints a short-lived key, so the
 * OpenAI key never reaches the phone) over a WebSocket, streams call audio both ways, and
 * answers the model's `ask_carmen` tool calls with Carmen's brain.
 */
class RealtimeConversation(
    context: Context,
    private val account: AiosAccount,
    private val log: EventLog,
    private val listener: LiveConversation.Listener,
    /** When the wake word or the talk button fired; the first audio logs the delay from it. */
    private val activatedAt: Long,
    /** The picked OpenAI voice id, or null for Carmen's configured voice. */
    private val voice: String?,
    /** The project every question of this call goes to ("היי לילו"), null for Carmen herself. */
    private val projectWord: String? = null,
) : LiveConversation {
    private val toolbox = ConversationTools(context, account, log, projectWord)
    private val projectReplies = ProjectReplies(account, activatedAt)
    private val memory = VoiceMemory(account, log)
    private val transcript = VoiceTranscript()
    private val worker = Executors.newSingleThreadScheduledExecutor()
    private val tools = Executors.newSingleThreadExecutor()
    private val responses = ResponseGate()

    /** Requests a project is working on now; its answers arrive through [pollProjectReplies]. */
    private val projectWait = ProjectWait()
    private val audio = ConversationAudio(context) { pcm -> sendAudio(pcm) }
    @Volatile private var socket: WebSocket? = null
    private var idleTimer: ScheduledFuture<*>? = null
    private val heard = HeardVoice()
    private var quietTimer: ScheduledFuture<*>? = null
    @Volatile private var ended = false
    @Volatile private var toolRunning = false

    /** Questions her brain is working on ([toolRunning] also covers the phone's quick tools). */
    private val brainPending = AtomicInteger(0)
    @Volatile private var heardCarmen = false

    /** The user is talking now: no typing sound over them. */
    @Volatile private var userSpeaking = false

    /** Held while the state follows [userSpeaking], so typing never starts over the user's words. */
    private val speechLock = Any()

    /** A call or media start waiting for Carmen's last line, then the end of the conversation. */
    @Volatile private var afterConversation: (() -> Unit)? = null
    @Volatile private var finishAfterNextResponse = false

    /** The server's opening line for this call (AIO-543); an older server sends none. */
    @Volatile private var greeting = FALLBACK_GREETING

    override fun start() {
        listener.onState(CarmenSession.State.CONNECTING)
        worker.execute {
            try {
                val (secret, model) = mintSession()
                val request = Request.Builder()
                    .url("wss://api.openai.com/v1/realtime?model=$model")
                    .header("Authorization", "Bearer $secret")
                    .build()
                socket = http.newWebSocket(request, events)
            } catch (e: Exception) {
                // IO, a malformed mint response or a refused token: never leave the call stuck connecting.
                end("error: ${e.message}")
            }
        }
    }

    override fun stop(reason: String) = end(reason)

    private fun mintSession(): Pair<String, String> {
        val owner = account.session()
        toolbox.owner = owner
        val body = LiveConversation.sessionRequest(owner.tenantId, voice)
        return account.callFunction("carmen-realtime-session", body, session = owner).use { response ->
            val json = JSONObject(response.body?.string() ?: "{}")
            if (!response.isSuccessful) {
                throw IOException(json.optString("message").ifEmpty { json.optString("error", "HTTP ${response.code}") })
            }
            greeting = if (projectWord != null) {
                ProjectCall.GREETING
            } else {
                json.optString("greeting").ifBlank { FALLBACK_GREETING }
            }
            json.getString("client_secret") to json.optString("model", "gpt-realtime-2.1")
        }
    }

    private val events = object : WebSocketListener() {
        override fun onOpen(webSocket: WebSocket, response: Response) {
            log.record(EventLog.Event.CONVERSATION_STARTED)
            runCatching { audio.start() }.onFailure {
                end("error: audio ${it.message}")
                return
            }
            projectWord?.let { send(ProjectCall.realtimeNote(it)) }
            greet()
            resetIdleTimer()
            pollProjectReplies()
        }

        override fun onMessage(webSocket: WebSocket, text: String) {
            // What was already on its way when the call ended must not speak or reopen the screen.
            if (ended) return
            runCatching { handle(JSONObject(text)) }
                .onFailure { log.record(EventLog.Event.ERROR, "Realtime event: ${it.message}") }
        }

        override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
            end("error: ${t.message}")
        }

        override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
            end("closed $code")
        }
    }

    private fun handle(event: JSONObject) {
        when (event.optString("type")) {
            "input_audio_buffer.speech_stopped" -> userSpeaking = false
            "input_audio_buffer.speech_started" -> {
                audio.interrupt()
                synchronized(speechLock) {
                    userSpeaking = true
                    listener.onState(CarmenSession.State.LISTENING)
                }
                resetIdleTimer()
            }
            "response.created" -> {
                responses.onCreated()
                resetIdleTimer()
            }
            "response.output_audio.delta", "response.audio.delta" -> {
                if (!heardCarmen) {
                    heardCarmen = true
                    log.record(EventLog.Event.VOICE_STARTED, "latency_ms=${System.currentTimeMillis() - activatedAt}")
                }
                listener.onState(CarmenSession.State.SPEAKING)
                audio.play(Base64.decode(event.getString("delta"), Base64.DEFAULT))
            }
            "response.output_audio_transcript.done", "response.audio_transcript.done" ->
                // Only Carmen's words are shown; the user's words are kept for memory, not displayed.
                event.optString("transcript").trim().takeIf { it.isNotEmpty() }?.let {
                    transcript.carmen(it)
                    listener.onTranscript(it)
                }
            "conversation.item.input_audio_transcription.completed" -> {
                val spoken = event.optString("transcript")
                transcript.user(spoken)
                endIfAsked(spoken)
                rememberIfAsked(spoken)
                if (!ended && isChecking()) listenWhenQuiet()
            }
            "response.output_item.done" -> event.optJSONObject("item")?.let(::maybeCallTool)
            "session.created" -> event.optJSONObject("session")?.let(::addPhoneTools)
            "response.done" -> {
                if (finishAfterNextResponse) {
                    finishAfterNextResponse = false
                    finishForPhoneAction()
                    return
                }
                if (responses.onDone()) requestResponse()
                listenWhenQuiet()
                resetIdleTimer()
            }
            "error" -> log.record(EventLog.Event.ERROR, "Realtime: ${event.optJSONObject("error")?.optString("message")}")
        }
    }

    /** Appends the phone's own tools to the ones the server gave the session (ask_carmen). */
    private fun addPhoneTools(session: JSONObject) {
        val tools = session.optJSONArray("tools") ?: JSONArray()
        toolbox.phoneDefinitions().forEach { tools.put(it) }
        send(
            JSONObject().put("type", "session.update").put(
                "session",
                JSONObject().put("type", "realtime").put("tools", tools),
            ),
        )
    }

    private fun maybeCallTool(item: JSONObject) {
        if (item.optString("type") != "function_call") return
        val name = item.optString("name")
        if (!toolbox.handles(name)) return
        val args = runCatching { JSONObject(item.optString("arguments")) }.getOrDefault(JSONObject())
        toolRunning = true
        if (name == ConversationTools.ASK_CARMEN) {
            brainPending.incrementAndGet()
            listenWhenQuiet()
        }
        tools.execute {
            // The call so far, so the brain's conversation starts with what was already said.
            val result = toolbox.run(name, args, transcript.turns())
            toolRunning = false
            if (name == ConversationTools.ASK_CARMEN) brainPending.decrementAndGet()
            if (result.handedOff) projectWait.sent()
            if (ended) return@execute
            result.afterConversation?.let { afterConversation = it }
            val project = toolbox.answersAs()
            val output = if (result.handedOff && project != null) {
                ProjectCall.waitingNote(project, ProjectCall.saidWait(transcript.turns()))
            } else {
                result.output
            }
            answerTool(item.optString("call_id"), output)
        }
    }

    /**
     * The user said goodbye ("סיימנו", "ביי") or turned the listening off ("סיים האזנה"): the call
     * ends now, with nothing more said. A phone call or media start already waiting for her last line stays.
     */
    private fun endIfAsked(spoken: String) {
        if (ended || afterConversation != null) return
        val reason = SpokenEnd.reason(spoken) ?: return
        log.record(EventLog.Event.PHONE_TOOL, "call ended by voice")
        end(reason)
    }

    private fun answerTool(callId: String, output: String) {
        send(
            JSONObject().put("type", "conversation.item.create").put(
                "item",
                JSONObject().put("type", "function_call_output")
                    .put("call_id", callId)
                    .put("output", output.take(MAX_TOOL_OUTPUT)),
            ),
        )
        if (responses.requestCreate()) requestResponse()
        resetIdleTimer()
    }

    /** Asks for Carmen's next answer; after a call or media start, that answer is her last line. */
    private fun requestResponse() {
        send(JSONObject().put("type", "response.create"))
        if (afterConversation != null) finishAfterNextResponse = true
    }

    /** Once her voice has played out: working while a check runs, else listening. */
    private fun listenWhenQuiet() {
        if (ended || worker.isShutdown) return
        runCatching {
            quietTimer?.cancel(false)
            quietTimer = worker.schedule({
                synchronized(speechLock) {
                    when {
                        ended -> Unit
                        userSpeaking || !audio.isIdle() || responses.isActive() -> listenWhenQuiet()
                        isChecking() -> {
                            listener.onState(CarmenSession.State.THINKING)
                            listenOnceChecked()
                        }
                        else -> listener.onState(CarmenSession.State.LISTENING)
                    }
                }
            }, QUIET_MS, TimeUnit.MILLISECONDS)
        }
    }

    /** The typing stops also when a wait runs out with no answer. */
    private fun listenOnceChecked() {
        quietTimer = worker.schedule({ if (isChecking()) listenOnceChecked() else listenWhenQuiet() }, QUIET_MS, TimeUnit.MILLISECONDS)
    }

    /** Whether the brain or a project is still working on a request. */
    private fun isChecking() = brainPending.get() > 0 || projectWait.isWaiting()

    /** Saves what the user asked to remember; she speaks of it only when the save failed. */
    private fun rememberIfAsked(spoken: String) {
        if (ended) return
        val turns = transcript.turns()
        // On its own thread: a goodbye right after the request must not cut the save off.
        thread(name = "carmen-remember") {
            val note = toolbox.rememberIfAsked(spoken, turns) ?: return@thread
            send(ProjectCall.realtimeMessage(note.text, role = if (note.spoken) "user" else "system"))
            if (note.spoken && responses.requestCreate()) requestResponse()
        }
    }

    /** Lets Carmen's last words play out, ends the conversation, then dials or starts the media. */
    private fun finishForPhoneAction(waitedMs: Long = 0) {
        if (ended) return
        if (!audio.isIdle() && waitedMs < MAX_LAST_LINE_MS) {
            worker.schedule({ finishForPhoneAction(waitedMs + POLL_MS) }, POLL_MS, TimeUnit.MILLISECONDS)
            return
        }
        val action = afterConversation
        afterConversation = null
        worker.schedule({
            end("phone action")
            runCatching { action?.invoke() }.onFailure { log.record(EventLog.Event.ERROR, "Phone action: ${it.message}") }
        }, PLAYBACK_TAIL_MS, TimeUnit.MILLISECONDS)
    }

    /**
     * Every [ProjectWait.pollMs] once the call has a conversation: a project's answer is
     * shown and handed to Carmen to read aloud, and kept in the transcript (aios#1671).
     */
    private fun pollProjectReplies() {
        if (ended || worker.isShutdown) return
        runCatching {
            worker.schedule({
                toolbox.brain.conversation?.let { conversation ->
                    runCatching { projectReplies.poll(conversation) }
                        .onFailure { log.record(EventLog.Event.ERROR, "Project replies: ${it.message.orEmpty().take(160)}") }
                        .getOrNull()
                        ?.forEach(::speakProjectReply)
                }
                pollProjectReplies()
            }, projectWait.pollMs(), TimeUnit.MILLISECONDS)
        }
    }

    private fun speakProjectReply(reply: ProjectReply) {
        if (ended) return
        if (reply.label !in toolbox.passedTo) projectWait.answered()
        log.record(EventLog.Event.PROJECT_REPLY, reply.label.orEmpty())
        transcript.carmen(reply.content)
        listener.onTranscript(reply.content)
        send(ProjectCall.realtimeMessage(ProjectReplies.spokenNote(reply, toolbox.answersAs(reply), toolbox.passedTo)))
        if (responses.requestCreate()) requestResponse()
        resetIdleTimer()
    }

    /** The one opening line of the call, then Carmen waits for the user's request. */
    private fun greet() {
        send(
            JSONObject().put("type", "response.create").put(
                "response",
                JSONObject().put("instructions", "Say exactly \"$greeting\" in Hebrew, nothing else, then wait."),
            ),
        )
    }

    private fun sendAudio(pcm: ByteArray) {
        if (CarmenSession.micMuted) return
        heard.note(pcm)
        send(
            JSONObject().put("type", "input_audio_buffer.append")
                .put("audio", Base64.encodeToString(pcm, Base64.NO_WRAP)),
        )
    }

    private fun send(event: JSONObject) {
        if (!ended) socket?.send(event.toString())
    }

    /** Ends the conversation after a stretch with no speech from either side. */
    private fun resetIdleTimer() {
        idleTimer?.cancel(false)
        if (ended || worker.isShutdown) return
        // A long brain call is not silence: wait for its answer before counting idle time.
        // Nor is the user's own long turn: silence counts only once nobody speaks.
        idleTimer = worker.schedule({ if (toolRunning || isChecking() || userSpeaking || heard.within(IDLE_MS)) resetIdleTimer() else end("idle") }, IDLE_MS, TimeUnit.MILLISECONDS)
    }

    @Synchronized
    private fun end(reason: String) {
        if (ended) return
        ended = true
        idleTimer?.cancel(false)
        quietTimer?.cancel(false)
        audio.stop()
        socket?.close(1000, null)
        worker.shutdown()
        tools.shutdownNow()
        log.record(EventLog.Event.CONVERSATION_ENDED, reason)
        thread(name = "carmen-memory") { memory.save(transcript, toolbox.brain.conversation, projectWord, projectReplies) }
        listener.onEnded(reason)
    }

    private companion object {
        const val IDLE_MS = 45_000L
        const val POLL_MS = 200L
        const val QUIET_MS = 600L
        const val MAX_LAST_LINE_MS = 6_000L
        const val PLAYBACK_TAIL_MS = 700L
        const val MAX_TOOL_OUTPUT = 8_000
        const val FALLBACK_GREETING = "כן, אני איתך."
        val http: OkHttpClient = OkHttpClient.Builder()
            .readTimeout(0, TimeUnit.MILLISECONDS)
            .pingInterval(20, TimeUnit.SECONDS)
            .build()
    }
}

/**
 * The Realtime API rejects `response.create` while a response is still streaming, so a tool
 * answer that arrives mid-response waits for `response.done` (same rule as the web client).
 */
class ResponseGate {
    private var active = false
    private var pending = false

    @Synchronized
    fun onCreated() {
        active = true
    }

    /** Whether a response is being generated now. */
    @Synchronized
    fun isActive(): Boolean = active

    /** Returns true when a queued `response.create` should be sent now. */
    @Synchronized
    fun onDone(): Boolean {
        active = false
        val send = pending
        pending = false
        return send
    }

    /** Returns true when `response.create` can be sent now; otherwise it is queued. */
    @Synchronized
    fun requestCreate(): Boolean {
        if (active) pending = true
        return !active
    }
}
