package co.il.aios.carmen

/** One word from the recognizer's final result, with its confidence (0..1). */
data class RecognizedWord(val word: String, val confidence: Double)

/**
 * A wake name: its words as the recognizer spells them, and the project word a call it opens
 * starts every question with (null: Carmen herself answers).
 */
data class WakeName(val words: List<String>, val projectWord: String? = null)

/**
 * Decides whether a final recognition result is a wake phrase: "היי כרמן" ("hey Carmen"),
 * "היי מיני מי" ("hey Mini Me") or "היי לילו" ("hey Lilo"), each after "hey" or "hi", with every
 * word at [minConfidence]. Carmen and Mini Me wake whichever character the organization uses;
 * Lilo opens a call whose questions go to the user's Claude project named "לילו" (aios#1671).
 *
 * The recognizer runs an English model restricted to [GRAMMAR]. The phrases sound the same in
 * Hebrew and English, and the look-alike words (Carmel, Karen, many, mommy, Mimi…) give similar
 * speech somewhere to land other than a wake name, which cuts false activations.
 */
class WakePhraseMatcher(private val minConfidence: Double = DEFAULT_MIN_CONFIDENCE) {

    fun matches(words: List<RecognizedWord>): Boolean = match(words) != null

    /** The wake name the result says, or null when it holds no wake phrase. */
    fun match(words: List<RecognizedWord>): WakeName? =
        words.indices.firstNotNullOfOrNull { start ->
            WAKE_NAMES.firstOrNull { name -> startsWithPhrase(words.subList(start, words.size), name.words) }
        }

    private fun startsWithPhrase(words: List<RecognizedWord>, name: List<String>): Boolean {
        val phrase = words.take(name.size + 1)

        return phrase.size == name.size + 1 &&
            phrase.first().word in GREETINGS &&
            phrase.drop(1).map { it.word } == name &&
            phrase.all { it.confidence >= minConfidence }
    }

    companion object {
        const val DEFAULT_MIN_CONFIDENCE = 0.8
        private val GREETINGS = setOf("hey", "hi")

        /**
         * The project word of a "היי לילו" call: the server routes a question that opens with it
         * to the user's project whose trigger word or alias it is (parseProjectTrigger).
         */
        const val LILO_PROJECT_WORD = "לילו"

        /**
         * "lilo" may be missing from the small English model's vocabulary (Vosk then drops it
         * from the grammar), so "lee low", which it surely has, wakes Lilo too.
         */
        val WAKE_NAMES = listOf(
            WakeName(listOf("carmen")),
            WakeName(listOf("mini", "me")),
            WakeName(listOf("lilo"), LILO_PROJECT_WORD),
            WakeName(listOf("lee", "low"), LILO_PROJECT_WORD),
        )

        /** Look-alikes of the wake names, so similar speech lands somewhere other than a wake phrase. */
        private val DECOYS = listOf(
            "carmel", "karen", "many", "mommy", "money", "mimi", "meanie", "him",
            "hello", "lily", "below", "lola",
        )

        /** Each word alone too, so a phrase heard only in part does not land on a wake phrase. */
        private val SINGLE_WORDS = (GREETINGS + WAKE_NAMES.flatMap { it.words } + DECOYS).distinct()

        private val WAKE_PHRASES = GREETINGS.flatMap { greeting ->
            WAKE_NAMES.map { name -> (listOf(greeting) + name.words).joinToString(" ") }
        }

        /** Vosk grammar (JSON array). "[unk]" absorbs every other sound. */
        val GRAMMAR: String =
            (WAKE_PHRASES + SINGLE_WORDS + "[unk]").joinToString(", ", "[", "]") { "\"$it\"" }
    }
}
