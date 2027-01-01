package co.il.aios.carmen

/** One word from the recognizer's final result, with its confidence (0..1) and its time in seconds. */
data class RecognizedWord(val word: String, val confidence: Double, val start: Double, val end: Double)

/**
 * A wake name: its words as the recognizer spells them, and the project word a call it opens
 * starts every question with (null: Carmen herself answers). [closing] must follow the name.
 * [soundAlikes] are names that sound like it: the recognizer knows them in the whole phrase too,
 * and they take some of its confidence, so the name itself then needs only [SOUND_ALIKES_MIN_CONFIDENCE].
 */
data class WakeName(
    val words: List<String>,
    val projectWord: String? = null,
    val closing: List<String> = emptyList(),
    val soundAlikes: List<String> = emptyList(),
) {
    val phrase: List<String> get() = words + closing
}

/**
 * Decides whether a final recognition result is a wake phrase: "היי כרמן" ("hey Carmen"),
 * "היי מיני מי" ("hey Mini Me"), "היי זומי" ("hey Zumi") or the whole "היי לילו שומעת", each after
 * "hey" or "hi", heard at [minConfidence]. The phrase must open the speech: right after other speech or noise it
 * is part of a sentence, not a call to her, so it wakes only after [MIN_SILENCE_S], and
 * its own words may not be further apart than [MAX_PAUSE_INSIDE_S]. While the phone plays music the
 * singing fills that silence, so a phrase with a [WakeName.closing] then wakes without it. Carmen, Mini Me and Zumi wake
 * whichever character the organization uses; Lilo opens a call whose questions go to the user's Claude project named "לילו" (aios#1671).
 *
 * זומי's own app wakes only to the whole "היי זומי שומעת" ([ZUMI_APP_NAMES]): like Lilo's, her name
 * is also said when talking to her elsewhere. The recognizer hears "היי זומי שומע" as the same words,
 * so that wakes her too.
 *
 * The recognizer runs an English model restricted to [grammar]. The phrases sound the same in
 * Hebrew and English, and the look-alike words (Carmel, Karen, many, mommy, Mimi…) give similar
 * speech somewhere to land other than a wake name, which cuts false activations.
 */
class WakePhraseMatcher(
    private val minConfidence: Double = DEFAULT_MIN_CONFIDENCE,
    private val names: List<WakeName> = WAKE_NAMES,
) {

    fun matches(words: List<RecognizedWord>, musicPlaying: Boolean = false): Boolean = match(words, musicPlaying) != null

    /** The wake name the result says, or null when it holds no wake phrase. */
    fun match(words: List<RecognizedWord>, musicPlaying: Boolean = false): WakeName? =
        words.indices.firstNotNullOfOrNull { start ->
            names.filter { (musicPlaying && it.closing.isNotEmpty()) || standsAlone(words, start, it) }
                .firstOrNull { startsWithPhrase(words.subList(start, words.size), it) }
        }

    /** "היי זומי, שמעת אותי?" starts like the whole phrase and goes on; the phrase has silence around it. */
    private fun standsAlone(words: List<RecognizedWord>, start: Int, name: WakeName): Boolean =
        silenceBefore(words, start) && (name.closing.isEmpty() || silenceBefore(words, start + name.phrase.size + 1))

    /** At either end of the result too, since a silence is what ends one. */
    private fun silenceBefore(words: List<RecognizedWord>, at: Int): Boolean =
        at == 0 || at >= words.size || words[at].start - words[at - 1].end >= MIN_SILENCE_S

    private fun startsWithPhrase(words: List<RecognizedWord>, name: WakeName): Boolean {
        val phrase = words.take(name.phrase.size + 1)
        // The name and the first word after it need the name's confidence. The greeting needs the full
        // one too, except in a whole phrase, where it may be split between "hey" and "hi".
        val sureWords = name.words.size + 2
        val nameMin = if (name.soundAlikes.isEmpty()) minConfidence else SOUND_ALIKES_MIN_CONFIDENCE
        val greetingMin = if (name.closing.isEmpty()) minConfidence else CLOSING_MIN_CONFIDENCE

        return phrase.size == name.phrase.size + 1 &&
            phrase.first().word in GREETINGS && phrase.first().confidence >= greetingMin &&
            phrase.drop(1).map { it.word } == name.phrase &&
            phrase.take(sureWords).drop(1).all { it.confidence >= nameMin } &&
            phrase.drop(sureWords).all { it.confidence >= CLOSING_MIN_CONFIDENCE } &&
            phrase.zipWithNext().all { (word, next) -> next.start - word.end <= MAX_PAUSE_INSIDE_S }
    }

    /** Each word alone too, so a phrase heard only in part does not land on a wake phrase. */
    private val singleWords = (GREETINGS + names.flatMap { it.phrase + it.soundAlikes.flatMap { alike -> alike.split(" ") } } + DECOYS).distinct()

    private val wakePhrases = GREETINGS.flatMap { greeting ->
        names.map { name -> (listOf(greeting) + name.phrase).joinToString(" ") }
    }

    /** Vosk grammar (JSON array). "[unk]" absorbs every other sound. */
    val grammar: String =
        (wakePhrases + nameOnlyPhrases() + soundAlikePhrases() + singleWords + "[unk]").joinToString(", ", "[", "]") { "\"$it\"" }

    /** The start of a phrase that needs a [WakeName.closing], so the name alone is heard as just that. */
    private fun nameOnlyPhrases(): List<String> = GREETINGS.flatMap { greeting ->
        names.filter { it.closing.isNotEmpty() }.map { (listOf(greeting) + it.words).joinToString(" ") }
    }.distinct()

    /**
     * "היי לילך שומעת" as a phrase of its own. As a lone word a sound-alike loses to the wake name,
     * since only the wake name goes on to the closing.
     */
    private fun soundAlikePhrases(): List<String> = GREETINGS.flatMap { greeting ->
        names.flatMap { name -> name.soundAlikes.map { (listOf(greeting, it) + name.closing).joinToString(" ") } }
    }

    companion object {
        const val DEFAULT_MIN_CONFIDENCE = 0.9

        /** "לילו" said fast still reaches 0.6 beside its sound-alikes. */
        const val SOUND_ALIKES_MIN_CONFIDENCE = 0.6

        /** Lower than for the name: "hey" and "hi" split the confidence, and the closing is no English word. */
        private const val CLOSING_MIN_CONFIDENCE = 0.5
        private const val MIN_SILENCE_S = 0.3
        private const val MAX_PAUSE_INSIDE_S = 0.5
        private val GREETINGS = setOf("hey", "hi")

        /** Opens every question of a "היי לילו שומעת" call, so the server routes it to that project (parseProjectTrigger). */
        const val LILO_PROJECT_WORD = "לילו"

        /** "שומעת" in the words of the small English model, which has no Hebrew. */
        private val SHOMAAT = listOf("show", "matt")

        /**
         * Where לילך, ליאור, מילו, הילה, אילון and "היי את לא שומעת" land instead of on "lilo".
         * "lulu", "leo" and "hilo" are left out: some voices that do say לילו are heard as those.
         */
        private val LILO_SOUND_ALIKES = listOf("lila", "lior", "milo", "hila", "elon", "at low")

        /**
         * The model knows "lilo". Adding "lee low" beside it splits the confidence between two
         * spellings of one sound, and neither then reaches [DEFAULT_MIN_CONFIDENCE].
         */
        val WAKE_NAMES = listOf(
            WakeName(listOf("carmen")),
            WakeName(listOf("mini", "me")),
            WakeName(listOf("lilo"), LILO_PROJECT_WORD, SHOMAAT, LILO_SOUND_ALIKES),
            // זומי, the assistant of organizations that pick her, answers herself like Carmen.
            // "zoomie" may be missing from the small model too, so "zoo me" wakes her as well.
            WakeName(listOf("zoomie")),
            WakeName(listOf("zoo", "me")),
        )

        /** The only wake phrase of זומי's own app: "היי זומי שומעת". */
        val ZUMI_APP_NAMES = listOf(listOf("zoomie"), listOf("zoo", "me")).map { WakeName(it, closing = SHOMAAT) }

        /** The wake names of this app: [appLook] is the one character it was built as, or empty. */
        fun namesFor(appLook: String): List<WakeName> = if (appLook == CarmenLook.ZUMI) ZUMI_APP_NAMES else WAKE_NAMES

        /** Look-alikes of the wake names, so similar speech lands somewhere other than a wake phrase. */
        private val DECOYS = listOf(
            "carmel", "karen", "many", "mommy", "money", "mimi", "meanie", "him",
            "hello", "lily", "below", "lola", "zoom", "zombie", "sumi",
        )
    }
}
