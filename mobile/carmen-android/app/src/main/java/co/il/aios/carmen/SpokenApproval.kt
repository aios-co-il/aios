package co.il.aios.carmen

/**
 * Reads the user's spoken answer to a message Carmen read back for approval. The app acts on a
 * clear yes or no itself, so a send never depends on the voice model calling the tool again
 * (seen in Production: "כן, מאשרים" four times and nothing was sent).
 */
object SpokenApproval {
    enum class Answer { YES, NO, NONE }

    private val YES = setOf(
        "כן", "מאשר", "מאשרת", "מאשרים", "אישור", "שלחי", "תשלחי", "שלח", "תשלח", "יאללה", "סבבה",
        "אוקיי", "אוקי", "בטח", "מעולה", "ok", "okay", "yes",
    )
    private val NO = setOf(
        "לא", "אל", "בטל", "בטלי", "תבטל", "תבטלי", "עזבי", "עזוב", "רגע", "חכי", "תחכי", "עצרי", "תעצרי",
        "no", "stop", "cancel",
    )

    /** Words that change the request rather than answer it: Carmen handles those. */
    private val CHANGE = setOf("אבל", "תשני", "שני", "תתקני", "תקני", "רק", "במקום", "תוסיפי", "תורידי")

    // A real yes is short; a long sentence with "כן" in it is usually something else.
    private const val MAX_YES_WORDS = 8

    fun parse(spoken: String): Answer {
        val words = spoken.lowercase().split(Regex("[^\\p{L}]+")).filter { it.isNotEmpty() }
        return when {
            words.any { it in NO } -> Answer.NO
            words.any { it in CHANGE } -> Answer.NONE
            words.any { it in YES } && words.size <= MAX_YES_WORDS -> Answer.YES
            else -> Answer.NONE
        }
    }
}

/**
 * Whether the user called off the checks Carmen is running ("תבטלי", "עזבי את זה", "שיניתי את
 * דעתי"). Read only while a brain question runs, so a plain "לא" to something else is not one.
 */
object SpokenCancel {
    private val WORDS = setOf("בטלי", "תבטלי", "ביטול", "עזבי", "תעזבי", "עצרי", "תעצרי", "cancel", "stop")
    private val PHRASES = listOf("לא צריך", "שיניתי את דעתי", "תשכחי מזה", "לא משנה")

    fun matches(spoken: String): Boolean {
        val text = spoken.lowercase()
        val words = text.split(Regex("[^\\p{L}]+")).filter { it.isNotEmpty() }
        return words.any { it in WORDS } || PHRASES.any { it in text }
    }
}

/**
 * Whether the user ended the call ("סיימנו", "אוקיי, סיימנו להיום", "זהו, סיימנו, את יכולה
 * לנתק עכשיו?"). Only a sentence made of nothing but goodbye words counts, so "סיימנו עם פסגות?"
 * goes on as a question. "לא סיימנו" does not end it, "לא, סיימנו" does. A cut-off syllable ("ס-- סיימנו") is skipped.
 */
object SpokenGoodbye {
    private val END = setOf(
        "סיימנו", "ביי", "להתראות", "נתקי", "תנתקי", "נתק", "תנתק", "לנתק", "bye", "goodbye",
    )
    private val PHRASES = listOf("סיימי את השיחה", "תסיימי את השיחה", "סגרי את השיחה", "תסגרי את השיחה")
    private val NOT_YET = Regex("(?:^|[^\\p{L}])לא\\s+(?:${END.joinToString("|")})")

    /** What people add around a goodbye; on their own they end nothing. */
    private val AROUND = setOf(
        "תודה", "רבה", "לך", "טוב", "אוקיי", "אוקי", "יאללה", "זהו", "סבבה", "בסדר", "מעולה", "אז", "אמרתי",
        "להיום", "בינתיים", "לעכשיו", "עכשיו", "כרגע", "לילה", "יום", "נדבר", "אחר", "כך", "מחר",
        "תפסיקי", "תסגרי", "תפסיק", "תסגור", "את", "אתה", "יכולה", "יכול", "אפשר", "בבקשה", "לא",
        "אה", "אהה", "אממ", "אמ", "לילו", "כרמן", "זומי", "מיני", "מי", "קאמון", "ok",
    )

    /** Whether [word] only surrounds a goodbye and asks for nothing itself. */
    fun surrounds(word: String): Boolean = word in AROUND

    fun matches(spoken: String): Boolean {
        if (NOT_YET.containsMatchIn(spoken)) return false
        val words = spoken.lowercase().split(Regex("[^\\p{L}]+")).filter { it.length > 1 }
        val text = words.joinToString(" ")
        return PHRASES.any { text == it } ||
            (words.any { it in END } && words.all { it in END || it in AROUND })
    }
}

/**
 * Whether the user ended the call and the wake word with it ("סיים האזנה", "לילו, תפסיקי להקשיב"):
 * the app then waits to be turned on again by hand. Like [SpokenGoodbye], only a sentence of
 * nothing else counts, so "סיים את ההאזנה להקלטה של פסגות" goes on as a request.
 */
object SpokenListeningOff {
    private val STOP = setOf(
        "סיים", "סיימי", "תסיים", "תסיימי", "לסיים", "סיום", "סיימנו", "הפסק", "הפסיקי", "תפסיק", "תפסיקי", "להפסיק",
        "עצור", "עצרי", "תעצור", "תעצרי", "לעצור", "כבה", "כבי", "תכבה", "תכבי", "לכבות",
    )
    private val LISTENING = setOf("האזנה", "ההאזנה", "להאזין", "להקשיב", "הקשבה", "ההקשבה")
    private val NOT = Regex("(?:^|[^\\p{L}])(?:לא|אל)\\s+(?:${STOP.joinToString("|")})(?!\\p{L})")

    fun matches(spoken: String): Boolean {
        if (NOT.containsMatchIn(spoken)) return false
        val words = spoken.lowercase().split(Regex("[^\\p{L}]+")).filter { it.length > 1 }
        return words.any { it in STOP } && words.any { it in LISTENING } &&
            words.all { it in STOP || it in LISTENING || SpokenGoodbye.surrounds(it) }
    }
}

/** Why a call ends when the user's own words end it. */
object SpokenEnd {
    const val GOODBYE = "goodbye"
    const val LISTENING_OFF = "listening off"

    /** The reason [spoken] ends the call for, null when it goes on. */
    fun reason(spoken: String): String? = when {
        SpokenListeningOff.matches(spoken) -> LISTENING_OFF
        SpokenGoodbye.matches(spoken) -> GOODBYE
        else -> null
    }
}
