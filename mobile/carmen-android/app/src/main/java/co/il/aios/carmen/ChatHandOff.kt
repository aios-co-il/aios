package co.il.aios.carmen

/**
 * The line that says a Claude has the message. It never reaches the screen: the chat shows the
 * assistant at work until the answer comes, so the user talks to one assistant and not to someone
 * passing it on (aios#1749). The server says so in a `handoff` event ([BrainStream]), which becomes
 * [line]; the server's own words are read only from a server without the event.
 */
object ChatHandOff {
    private val SENT_LINE = Regex("""^(?:\S+ )?(?:העברתי|מעבירה)(?: את הבקשה| את זה)? ל-?(\S+?)[.,!]?(?:\s.*)?$""")

    /** The server's line, exactly as it writes it, also after other words of the same answer. */
    private val SERVER_LINE = Regex("""^(?:\S+ )?העברתי ל-?.+ התשובה (?:תגיע לכאן|תופיע כאן)\.$""")

    /** How long the chat shows the assistant at work before it shows [SLOW] instead. */
    const val MAX_WAIT_MS = 10 * 60_000L

    /** Shown when the answer takes long; it still joins the chat when it comes. */
    const val SLOW = "זה לוקח קצת יותר זמן מהרגיל. התשובה תופיע כאן."

    /** The hand-off to [label] in the words [projectOf] and [ownClaudeOf] read; [own] is the user's own Claude. */
    fun line(label: String, own: Boolean): String =
        if (own) "העברתי ל$label ⏳ התשובה תופיע כאן." else "העברתי ל-$label התשובה תגיע לכאן."

    /** Whether [text] is, or ends with, the server's own line. An answer that tells of passing something on is not. */
    fun isServerLine(text: String): Boolean = SERVER_LINE.matches(lastParagraph(text))

    private fun lastParagraph(text: String): String = text.trim().substringAfterLast("\n\n").trim()

    /** The project [answer] hands the message to, or null when it is a real answer. */
    fun projectOf(answer: String): String? {
        // Words shown before the hand-off come in the same answer ("רגע, אני על זה.").
        val line = if (isServerLine(answer)) lastParagraph(answer) else answer.trim()
        if (line.length > MAX_LINE || line.contains('\n')) return null
        return ownClaudeOf(line) ?: SENT_LINE.find(line)?.groupValues?.get(1)?.takeIf { it.isNotBlank() }
    }

    /**
     * The label of the user's own Claude when [answer] is the line that hands the question to it
     * ("העברתי לזומי ⏳ התשובה תופיע כאן.", `route-run-to-org-claude.ts`), else null.
     */
    fun ownClaudeOf(answer: String): String? = OWN_CLAUDE_LINE.find(answer.trim())?.groupValues?.get(1)

    private const val MAX_LINE = 120

    /** The whole label, which may be several words. Only this line has ⏳; a project's has ✅ (`hand-off-line.ts`). */
    private val OWN_CLAUDE_LINE = Regex("""^העברתי ל(.+?) ⏳ התשובה תופיע כאן\.$""")
}
