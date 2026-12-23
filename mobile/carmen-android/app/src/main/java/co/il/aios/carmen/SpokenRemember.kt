package co.il.aios.carmen

/**
 * What the user asked to remember, in their own words ("תזכרי שאורי הוא הבעלים", "תשימי לך
 * בזיכרון ש…"). The app saves it itself, so it is kept whatever the voice model does with it
 * (seen in Production: she said "רשמתי" and nothing was saved).
 */
object SpokenRemember {
    private const val START = "(?<!\\p{L})"

    /** "אל תזכרי את זה" asks for the opposite. */
    private const val NOT_DENIED = "(?<!(?<!\\p{L})[וש]?אל\\s)"
    private const val END = "(?!\\p{L})"

    /** Asks to remember on their own. */
    private val REMEMBER = Regex("$START$NOT_DENIED(?:ו|ש)?(?:תזכרי|תזכור|זכרי|תזכרו)$END")

    /** Ask to remember only together with [MEMORY]: "תרשמי ביומן" is a calendar request. */
    private val WRITE = Regex("$START$NOT_DENIED(?:ו|ש)?(?:תרשמי|רשמי|תרשום|תשמרי|שמרי|תשמור|תשימי|שימי|תכניסי|הכניסי|תוסיפי)$END")
    private val MEMORY = Regex("$START(?:[בל]זי?כרון|לעצמך|אצלך)$END")

    /** Words that say nothing about what to remember. */
    private val BARE = Regex("$START(?:את|זה|לך|לי|גם|בבקשה|טוב|אוקיי|לילו|כרמן|של|הפרויקט|פרויקט)$END")
    private const val MIN_WORDS = 3
    private const val MAX_CHARS = 900

    /**
     * The words to save for [spoken], or null when it asks to remember nothing. "תזכרי את זה"
     * says too little alone, so it takes along the [turns] just before it.
     */
    fun words(spoken: String, turns: List<Pair<String, String>>): String? {
        val said = spoken.trim()
        val asks = REMEMBER.containsMatchIn(said) || (WRITE.containsMatchIn(said) && MEMORY.containsMatchIn(said))
        if (!asks) return null

        if (ownWords(said) >= MIN_WORDS) return said.take(MAX_CHARS)
        val before = turns.dropLastWhile { it.second.trim() == said }.takeLast(2)
            .joinToString("\n") { (role, text) -> (if (role == "user") "המשתמש: " else "את: ") + text.trim() }
        return if (before.isEmpty()) said.take(MAX_CHARS) else "$said\n(על מה שנאמר לפני כן) $before".take(MAX_CHARS)
    }

    /** How many words are left once the request itself is taken out. */
    private fun ownWords(said: String): Int =
        listOf(REMEMBER, WRITE, MEMORY, BARE).fold(said) { text, words -> words.replace(text, " ") }
            .split(Regex("[^\\p{L}\\p{N}]+")).count { it.isNotEmpty() }
}
