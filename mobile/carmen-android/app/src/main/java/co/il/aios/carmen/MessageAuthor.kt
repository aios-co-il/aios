package co.il.aios.carmen

/**
 * A project's answer opens with its WhatsApp header, "🐙 *לילו*" (`_shared/project-routes/prefix.ts`).
 * WhatsApp needs it to tell the projects apart; the app shows the character's avatar beside the
 * bubble instead, so the header, and the project's emoji repeated at the start of the answer,
 * are taken off.
 */
object MessageAuthor {
    data class Signed(val label: String?, val body: String)

    private val HEADER = Regex("""^(\S{1,8})\s+\*([^*\n]{1,40})\*[ \t]*(?:\n|$)""")

    fun split(text: String): Signed {
        val match = HEADER.find(text) ?: return Signed(null, text)
        val emoji = match.groupValues[1]
        val body = text.substring(match.range.last + 1).trimStart('\n')
        val bare = if (body.startsWith("$emoji ")) body.removePrefix("$emoji ") else body
        return Signed(match.groupValues[2].trim(), bare)
    }
}
