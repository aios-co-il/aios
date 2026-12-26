package co.il.aios.carmen

/**
 * The input's text during one dictation: what was typed before it, the dictated words (replaced as
 * more is heard, and at the end by the accurate transcript), and what the user types after them.
 * Once the user sends, clears or edits the dictated words, they are the user's: a later version of
 * the same words must not bring the old text back.
 */
class DictatedText(typed: String) {
    private var before = typed
    private var shown: String? = null

    /** Whether [current] still holds the dictated words as shown; before any word shows, it always does. */
    fun isIntact(current: String): Boolean = shown?.let(current::startsWith) ?: true

    /** The input's text once [words] take the place of the ones shown, or null when those are no longer there. */
    fun withWords(words: String, current: String): String? {
        val last = shown
        if (last == null) {
            // Nothing dictated shows yet, so all of it was typed.
            if (words.isBlank()) return current
            before = current
        } else if (!current.startsWith(last)) {
            return null
        }
        val typedAfter = last?.let(current::removePrefix).orEmpty()
        val next = if (words.isBlank()) before else ChatDictation.appended(before, words)
        shown = next.takeIf { words.isNotBlank() }
        if (shown == null) before = next + typedAfter
        return next + typedAfter
    }
}
