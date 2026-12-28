package co.il.aios.carmen

/**
 * Carmen's line handing a typed message to a Claude project (`hand-off-line.ts`: "🐙 העברתי
 * ל-לילו ✅ התשובה תגיע לכאן."): the chat shows "<project> עונה…" instead and waits for the
 * project's own answer, so the user talks to the project and not to someone passing it on
 * (aios#1749).
 */
object ChatHandOff {
    private val SENT_LINE = Regex("""^(?:\S+ )?(?:העברתי|מעבירה)(?: את הבקשה| את זה)? ל-?(\S+?)[.,!]?(?:\s.*)?$""")

    /** How long the chat waits for the project's answer before it shows Carmen's line after all. */
    const val MAX_WAIT_MS = 10 * 60_000L

    /** The project [answer] hands the message to, or null when it is a real answer. */
    fun projectOf(answer: String): String? {
        val line = answer.trim()
        if (line.length > MAX_LINE || line.contains('\n')) return null
        return SENT_LINE.find(line)?.groupValues?.get(1)?.takeIf { it.isNotBlank() }
    }

    /**
     * The label of the user's own Claude when [answer] is the line that hands the question to it
     * ("העברתי לזומי ⏳ התשובה תופיע כאן.", `route-run-to-org-claude.ts`), else null.
     */
    fun ownClaudeOf(answer: String): String? = projectOf(answer)?.takeIf { OWN_CLAUDE_MARK in answer }

    /** The waiting line in place of Carmen's hand-off. */
    fun waitingLine(project: String): String = "$project עונה…"

    private const val MAX_LINE = 120

    /** Only the own Claude's hand-off line has it; a project's has ✅ (`hand-off-line.ts`). */
    private const val OWN_CLAUDE_MARK = "⏳"
}
