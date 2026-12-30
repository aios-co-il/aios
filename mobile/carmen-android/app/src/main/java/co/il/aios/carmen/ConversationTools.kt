package co.il.aios.carmen

import android.content.Context
import org.json.JSONObject
import java.util.concurrent.ConcurrentHashMap

/**
 * The tools Carmen can call during a live conversation, whichever voice provider runs it:
 * her brain (`ask_carmen`), the pronunciation dictionary, WhatsApp sends, reminders, call recordings and the phone tools.
 */
class ConversationTools(
    context: Context,
    private val account: AiosAccount,
    private val log: EventLog,
    /** The project every question of this call goes to ("היי לילו"), null for Carmen herself. */
    projectWord: String? = null,
) {

    /** The call's project; naming Carmen ("כרמן, …") hands the rest of the call to her. */
    private var projectWord: String? = projectWord

    /** The user's projects, read once per call when the first question goes out. */
    private val routes: List<ProjectRoute> by lazy {
        runCatching { account.projectRoutes() }
            .onFailure { log.record(EventLog.Event.ERROR, "Project routes: ${it.message.orEmpty().take(160)}") }
            .getOrDefault(emptyList())
    }

    /** The labels of the projects this call passed a request to, besides its own. */
    val passedTo: MutableSet<String> = ConcurrentHashMap.newKeySet()

    val brain = CarmenBrain(account)
    private val sharedMemory = SharedMemory(account, log)
    private val pronunciations = Pronunciations(account)
    private val whatsApp = WhatsAppSend(account)
    private val phone = PhoneTools(context)
    private val reminders = ReminderTools(context)
    private val callRecording = ShareCallRecording(context)
    private val openApp = OpenApp(context)

    /** The user's own Claude once it got a question of this call: its answer is the assistant's own. */
    @Volatile private var ownClaude: String? = null

    /** The project this call's questions go to now, or null when Carmen answers herself. */
    fun activeProject(): String? = projectWord?.takeIf { it != CARMEN }

    /** Whose answers, coming later, the voice says as its own: the call's project, else the own Claude. */
    fun answersAs(): String? = activeProject() ?: ownClaude

    /** Whose words the voice says [reply] as: the call's project, or the own Claude for its own answers only. */
    fun answersAs(reply: ProjectReply): String? = speaksAs(reply, activeProject(), ownClaude)

    fun handles(name: String): Boolean =
        name == ASK_CARMEN || name == Pronunciations.TOOL || name == WhatsAppSend.TOOL ||
            name == ShareCallRecording.TOOL || name == OpenApp.TOOL || phone.handles(name) || reminders.handles(name)

    /** The tools the phone adds to the session's own ones (OpenAI Realtime only). */
    fun phoneDefinitions(): List<JSONObject> =
        phone.definitions() + reminders.definitions() + callRecording.definition() + openApp.definition() + whatsApp.definition()

    /**
     * Blocking. Runs a tool and returns the answer for the voice model, plus a step to run once
     * the conversation ends (a call or media start). [turns] is the call so far, for the brain.
     */
    fun run(name: String, args: JSONObject, turns: List<Pair<String, String>>): PhoneTools.Result = when (name) {
        ASK_CARMEN -> {
            val asked = args.optString("question")
            val toCarmen = projectWord != null && projectWord != CARMEN && addressesCarmen(asked)
            // Every later question names her too, so the server hands the chat to her even if
            // this one fails before it arrives.
            if (toCarmen) projectWord = CARMEN
            val other = activeProject()?.let { handedTo(it, asked, routes) }
            val question = if (other == null) projectQuestion(projectWord, asked) else projectQuestion(other.word, asked)
            log.record(EventLog.Event.BRAIN_CALLED, question.take(80))
            // Known before it is sent, so an answer that comes at once is read as that project's.
            val newlyPassed = other != null && passedTo.add(other.label)
            val answer = brain.ask(question, turns)
            val passedOn = other != null && ChatHandOff.projectOf(answer) != null
            if (other != null && newlyPassed && !passedOn) passedTo -= other.label
            val project = activeProject()
            when {
                // First, so the voice model's cut of a long answer keeps it.
                toCarmen -> PhoneTools.Result("${ProjectCall.CARMEN_TAKES_OVER}\n$answer")
                other != null -> PhoneTools.Result(
                    if (passedOn) ProjectCall.passedOnNote(other.label) else ProjectCall.handedOffNote(other.label, answer),
                )
                project != null -> projectResult(project, answer)
                else -> {
                    ChatHandOff.ownClaudeOf(answer)?.let { ownClaude = it }
                    ownClaudeResult(answer) ?: PhoneTools.Result(answer)
                }
            }
        }
        Pronunciations.TOOL -> {
            log.record(EventLog.Event.PHONE_TOOL, name)
            PhoneTools.Result(pronunciations.save(args.optString("term"), args.optString("spoken")))
        }
        WhatsAppSend.TOOL -> {
            log.record(EventLog.Event.PHONE_TOOL, name)
            PhoneTools.Result(whatsApp.run(args, turns))
        }
        else -> {
            log.record(EventLog.Event.PHONE_TOOL, name)
            when {
                name == ShareCallRecording.TOOL -> callRecording.run(args)
                name == OpenApp.TOOL -> openApp.run(args)
                reminders.handles(name) -> reminders.run(name, args)
                else -> phone.run(name, args)
            }
        }
    }

    /**
     * Blocking. The user's spoken answer to a WhatsApp message read back for approval: a clear yes
     * sends it here, a no drops it. Returns the note for Carmen to confirm the send, or null.
     */
    fun answerPendingSend(spoken: String): String? {
        if (!whatsApp.hasPending()) return null
        return when (SpokenApproval.parse(spoken)) {
            SpokenApproval.Answer.YES -> {
                log.record(EventLog.Event.PHONE_TOOL, "${WhatsAppSend.TOOL} spoken yes")
                val result = whatsApp.confirmPending() ?: return null
                "[הודעת מערכת, לא מהמשתמש] המשתמש אישר בקול, והאפליקציה טיפלה בשליחה: $result " +
                    "אמרי לו את זה במשפט אחד, ואל תקראי שוב ל-${WhatsAppSend.TOOL}."
            }
            SpokenApproval.Answer.NO -> {
                whatsApp.cancelPending()
                null
            }
            SpokenApproval.Answer.NONE -> null
        }
    }

    /** The user and organization this call was opened for: what they ask to remember is kept there. */
    @Volatile var owner: AiosAccount.Session? = null

    /**
     * Blocking. Saves what the user asked to remember in [spoken] to the shared memory. Returns
     * the note for the voice model, or null when nothing was asked.
     */
    fun rememberIfAsked(spoken: String, turns: List<Pair<String, String>>): SharedMemory.Note? =
        owner?.let { owner -> SpokenRemember.words(spoken, turns)?.let { sharedMemory.save(it, owner) } }

    companion object {
        const val ASK_CARMEN = "ask_carmen"

        /**
         * The project besides [project] that [question] is for: the one it opens with, or the one it
         * asks to pass the request to. Null keeps it in the call's own. Only the question counts: the
         * user's last words may already be about something else, and a sent request can't be taken back.
         */
        fun handedTo(project: String, question: String, routes: List<ProjectRoute>): ProjectRoute? {
            if (addressesCarmen(question)) return null
            val others = routes.filterNot { it.answersTo(project) }
            return ProjectHandOver.opening(question, others) ?: ProjectHandOver.asked(question, others)
        }

        /** The call's [project], else [ownClaude] when [reply] is its answer; null for another project's. */
        fun speaksAs(reply: ProjectReply, project: String?, ownClaude: String?): String? =
            project ?: ownClaude?.takeIf { it == reply.label }

        /** The result of a question the server handed to the user's own Claude, or null for a real [answer]. */
        fun ownClaudeResult(answer: String): PhoneTools.Result? = ChatHandOff.ownClaudeOf(answer)?.let { projectResult(it, answer) }

        /** The result of a question sent to [project]: on its way, or the brain's own [answer] (an error). */
        fun projectResult(project: String, answer: String): PhoneTools.Result =
            if (ChatHandOff.projectOf(answer) != null) {
                PhoneTools.Result(ProjectCall.waitingNote(project, saidWait = false), handedOff = true)
            } else {
                PhoneTools.Result(ProjectCall.handedOffNote(project, answer))
            }

        /**
         * The question as the brain gets it: in a project call it opens with the project word, so
         * the server hands it straight to that project (aios#1671); unchanged otherwise.
         */
        fun projectQuestion(projectWord: String?, question: String): String {
            val trimmed = question.trim()
            if (projectWord == null || trimmed.isEmpty() || addressesCarmen(trimmed)) return trimmed
            // Carmen's own name counts only as the server reads it (addressesCarmen), above.
            if (projectWord != CARMEN && opensWith(trimmed, projectWord)) return trimmed
            return "$projectWord $trimmed"
        }

        /** Whether [text] opens with [word] as a whole word ("כרמן, …" yes, "כרמנית" no). */
        private fun opensWith(text: String, word: String): Boolean =
            text.startsWith(word) && (text.length == word.length || !text[word.length].isLetterOrDigit())

        /** The call's project word once Carmen took the call over: her name opens each question. */
        const val CARMEN = "כרמן"

        /** Carmen's name opening a question ("כרמן, …", "קרמן, …", "היי מיני מי …"), as the server reads it (focus.ts). */
        private val CARMEN_ADDRESS = Regex("^\\s*(?:היי\\s+)?(?:כרמן|קרמן|מיני\\s?מי)(?=$|[\\s,:.!?\\-–—])")

        /** Whether the question names Carmen first, so it is hers and not the call's project. */
        fun addressesCarmen(question: String): Boolean = CARMEN_ADDRESS.containsMatchIn(question)
    }
}
