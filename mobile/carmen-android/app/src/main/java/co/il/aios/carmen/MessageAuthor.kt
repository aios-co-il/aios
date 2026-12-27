package co.il.aios.carmen

/**
 * A project's answer opens with its WhatsApp header, "📣 *שיווק*", or "*לילו*" for a route with no
 * symbol (`_shared/project-routes/prefix.ts`).
 * WhatsApp needs it to tell the projects apart; the app shows the character's avatar beside the
 * bubble instead, so the header, and the project's emoji repeated at the start of the answer,
 * are taken off.
 */
object MessageAuthor {
    data class Signed(val label: String?, val body: String, val emoji: String? = null)

    /** What `projectHeader` writes for a route with no emoji of its own: none. */
    const val DEFAULT_EMOJI = ""

    private val HEADER = Regex("""^(?:(\S{1,8})\s+)?\*(.{1,40}?)\*[ \t]*(?:\n|$)""")

    /**
     * Takes the header off only when [isProject] knows its label and emoji as one of the user's
     * projects; an ordinary bold heading, or a project no longer listed, keeps its text.
     */
    fun split(text: String, isProject: (label: String, emoji: String) -> Boolean): Signed {
        val match = HEADER.find(text) ?: return Signed(null, text)
        val emoji = match.groupValues[1]
        val label = match.groupValues[2].trim()
        if (!isProject(label, emoji)) return Signed(null, text)
        val body = text.substring(match.range.last + 1).trimStart('\n')
        val bare = if (emoji.isNotEmpty() && body.startsWith("$emoji ")) body.removePrefix("$emoji ") else body
        return Signed(label, bare, emoji)
    }

    /** The emoji a route's header carries. */
    fun headerEmoji(routeEmoji: String?): String = routeEmoji?.trim()?.takeIf { it.isNotEmpty() } ?: DEFAULT_EMOJI
}
