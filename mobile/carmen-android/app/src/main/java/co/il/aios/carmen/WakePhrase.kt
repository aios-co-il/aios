package co.il.aios.carmen

/** One word from the recognizer's final result, with its confidence (0..1). */
data class RecognizedWord(val word: String, val confidence: Double)

/**
 * Decides whether a final recognition result is a wake phrase: "היי כרמן" ("hey Carmen") or
 * "היי מיני מי" ("hey Mini Me"), each after "hey" or "hi", with every word at [minConfidence].
 * Both phrases wake whichever character the organization uses; the session answers as it.
 *
 * The recognizer runs an English model restricted to [GRAMMAR]. The phrases sound the same in
 * Hebrew and English, and the look-alike words (Carmel, Karen, many, mommy, Mimi…) give similar
 * speech somewhere to land other than a wake name, which cuts false activations.
 */
class WakePhraseMatcher(private val minConfidence: Double = DEFAULT_MIN_CONFIDENCE) {

    fun matches(words: List<RecognizedWord>): Boolean =
        words.indices.any { start ->
            WAKE_NAMES.any { name -> startsWithPhrase(words.subList(start, words.size), name) }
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
        private val WAKE_NAMES = listOf(listOf("carmen"), listOf("mini", "me"))

        /** Look-alikes of the wake names, so similar speech lands somewhere other than a wake phrase. */
        private val DECOYS = listOf("carmel", "karen", "many", "mommy", "money", "mimi", "meanie", "him")

        /** Each word alone too, so a phrase heard only in part does not land on a wake phrase. */
        private val SINGLE_WORDS = GREETINGS + WAKE_NAMES.flatten() + DECOYS

        private val WAKE_PHRASES = GREETINGS.flatMap { greeting ->
            WAKE_NAMES.map { name -> (listOf(greeting) + name).joinToString(" ") }
        }

        /** Vosk grammar (JSON array). "[unk]" absorbs every other sound. */
        val GRAMMAR: String =
            (WAKE_PHRASES + SINGLE_WORDS + "[unk]").joinToString(", ", "[", "]") { "\"$it\"" }
    }
}
