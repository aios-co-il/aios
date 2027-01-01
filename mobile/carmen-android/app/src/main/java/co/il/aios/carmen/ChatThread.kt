package co.il.aios.carmen

/**
 * One conversation of the chat screen: with the organization's assistant, or straight with a
 * Claude project ([project]). Main thread only.
 */
class ChatThread(var project: ProjectRoute?, private val restored: OrgConversation? = null) {
    val messages = mutableListOf<CarmenChat.Message>()
    val watches = mutableListOf<ReplyWatch>()

    /** How many messages were added while another conversation was on screen. */
    var unread = 0

    /** Counts [count] new messages as unread, unless this conversation is the one [onScreen]. */
    fun arrived(count: Int, onScreen: Boolean) {
        if (!onScreen) unread += count
    }

    private var brain: CarmenBrain? = null

    /** The server conversation the typed messages are in, once there is one. */
    val conversation: OrgConversation? get() = brain?.conversation ?: restored

    /** The project's hand-off line while its answer is awaited, else null. */
    val waitingLine: String? get() = watches.firstNotNullOfOrNull { it.waitingLine }

    fun brain(account: AiosAccount): CarmenBrain = brain ?: CarmenBrain(account, restored).also { brain = it }

    /**
     * What the brain is asked for a typed [text]: in a project's conversation it opens with the
     * project's word, so the server hands it straight there (ConversationTools.projectQuestion).
     */
    fun question(text: String, pictures: Int): String =
        ConversationTools.projectQuestion(project?.word, ChatPictures.turnText(text, pictures))

    /**
     * The conversation as the brain reads it: a message of pictures alone reads as the label sent
     * with it. What was said elsewhere stays out: the project knows it, and the server would keep
     * it again as said here.
     */
    fun history(): List<Pair<String, String>> = messages.filter { it.typedHere }.map { it.role.api to ChatPictures.turnText(it.text, it.pictures.size) }

    /** Whether the shared thread already brought the project's [answer] here. */
    fun hasFromServer(answer: String): Boolean =
        messages.takeLast(RECENT).any { it.surface != null && it.role == CarmenChat.Role.CARMEN && it.text == answer.trim() }

    /** Keeps [watch], with the typed conversation's own and the latest few of the calls. */
    fun keep(watch: ReplyWatch) {
        watches.remove(watch)
        watches.add(watch)
        val calls = watches.filter { it.conversation != conversation }
        watches.removeAll(calls.dropLast(MAX_CALL_WATCHES))
    }

    private companion object {
        const val MAX_CALL_WATCHES = 3
        const val RECENT = 20
    }
}

/**
 * A server conversation whose project answers belong in a [ChatThread]. An answer may come long
 * after the question, so the chat keeps reading for it on every visit until [EXPIRES_MS] passed.
 */
class ReplyWatch(
    val conversation: OrgConversation,
    val replies: ProjectReplies,
    /** When the project was last asked there. */
    var askedAt: Long,
    /** Set while the answer is awaited: the chat shows her at work, or after a while that it takes long. */
    var waitingLine: String? = null,
) {
    var readAt = 0L

    fun isDue(now: Long): Boolean = interval(askedAt, now)?.let { now - readAt >= it } ?: false

    /** Whether the chat stops showing her at work and says it takes long. */
    fun gaveUp(now: Long): Boolean = waitingLine != null && now - askedAt >= ChatHandOff.MAX_WAIT_MS

    companion object {
        private const val SLOW_MS = 30_000L
        private const val EXPIRES_MS = 3 * 24 * 60 * 60_000L

        /** How often to read for a question asked at [askedAt]; null once it is too old. */
        fun interval(askedAt: Long, now: Long): Long? = when {
            now - askedAt < ChatHandOff.MAX_WAIT_MS -> 0L
            now - askedAt < EXPIRES_MS -> SLOW_MS
            else -> null
        }
    }
}
