package co.il.aios.carmen

import java.text.Normalizer

/** One person in the phone's contacts, with every number saved for them. */
data class PhoneContact(val name: String, val numbers: List<ContactNumber>)

/** A saved number and its label as the phone shows it ("נייד", "עבודה"). */
data class ContactNumber(val number: String, val label: String)

/**
 * What a contact search found: the best matches, and how many matched in total. [similar]: nobody
 * matched the whole name, and these are the closest names, so the user has to say who they meant.
 */
data class ContactMatches(val contacts: List<PhoneContact>, val total: Int, val similar: Boolean = false)

/**
 * Finds contacts the way people say them: a name in Hebrew or English, with or without vowel
 * letters (עדווה, אדוה, Adva), any word order, or a phone number in any format.
 */
object ContactSearch {
    private const val MIN_NUMBER_DIGITS = 5

    // Israeli numbers are saved as 052…, +972 52… or 972-52…; the last 9 digits identify them.
    private const val NUMBER_TAIL = 9

    // Two short names one consonant apart (דני, דנה) are different people, not a misheard one.
    private const val MIN_NEAR_SOUND = 4

    /** True when the query is a phone number rather than a name. */
    fun isNumber(query: String): Boolean =
        query.count { it.isDigit() } >= MIN_NUMBER_DIGITS && query.none { it.isLetter() }

    /**
     * The best [limit] matches for a name or number, strongest first. When nobody matches the
     * whole name, the closest names instead: speech recognition often gets a surname wrong.
     */
    fun find(contacts: List<PhoneContact>, query: String, limit: Int): ContactMatches {
        val exact = if (isNumber(query)) {
            val wanted = numberKey(query)
            contacts.filter { contact -> contact.numbers.any { numberKey(it.number) == wanted } }.map { it to 1 }
        } else {
            val spoken = words(query).map(::SpokenWord)
            val named = contacts.map { it to words(it.name) }
            val whole = if (spoken.isEmpty()) emptyList() else named.scored { nameScore(spoken, it) }
            if (whole.isEmpty()) {
                val close = named.scored { similarity(spoken, it) }
                return ranked(close, limit, similar = close.isNotEmpty())
            }
            whole
        }
        return ranked(exact, limit, similar = false)
    }

    /** The contacts whose name words score above 0. */
    private fun List<Pair<PhoneContact, List<String>>>.scored(score: (List<String>) -> Int): List<Pair<PhoneContact, Int>> =
        mapNotNull { (contact, nameWords) -> score(nameWords).takeIf { it > 0 }?.let { contact to it } }

    /**
     * One word of the query for one search. It remembers its score against each saved word, since a
     * phone book repeats first names, and scoring every contact anew took up to 18 seconds on a
     * large one: longer than the voice model waits.
     */
    private class SpokenWord(private val text: String) {
        private val sounds = sounds(text)
        private val hebrew = isHebrew(text)
        private val scores = HashMap<String, Int>()
        private val nearScores = HashMap<String, Int>()

        /** How well the word matches a saved one, 0 = no match. */
        fun score(saved: String): Int = scores.getOrPut(saved) {
            when {
                text == saved -> 4
                saved.startsWith(text) && text.length >= 2 -> 3
                sounds(saved).any { it.isNotEmpty() && it in sounds } -> if (hebrew == isHebrew(saved)) 2 else 1
                else -> 0
            }
        }

        /** [score], or 1 when the words only sound nearly alike. */
        fun nearScore(saved: String): Int = nearScores.getOrPut(saved) {
            score(saved).takeIf { it > 0 } ?: if (soundsNear(sounds, sounds(saved))) 1 else 0
        }
    }

    private fun ranked(scored: List<Pair<PhoneContact, Int>>, limit: Int, similar: Boolean): ContactMatches {
        val ranked = scored.sortedWith(compareByDescending<Pair<PhoneContact, Int>> { it.second }.thenBy { it.first.name })
        return ContactMatches(ranked.take(limit).map { it.first }, ranked.size, similar)
    }

    /** Merges duplicate rows (one per number and per synced account) into one entry per person. */
    fun merge(rows: List<Pair<String, ContactNumber>>): List<PhoneContact> =
        rows.groupBy({ it.first.trim() }, { it.second })
            .filterKeys { it.isNotEmpty() }
            .map { (name, numbers) -> PhoneContact(name, numbers.distinctBy { numberKey(it.number) }) }

    /** The part of a number that stays the same however it was saved. */
    fun numberKey(number: String): String = number.filter { it.isDigit() }.takeLast(NUMBER_TAIL)

    /**
     * How well every spoken word matches some word of the saved name: an exact word beats a
     * prefix, a prefix beats a sound-alike in the same script (עדווה / אדוה), and that beats a
     * sound-alike across scripts (עדווה / Adva). 0 = no match. AIO-566: "עדווה" listed English
     * names that sound alike first and the wanted "אדוה" fell outside the shown matches.
     */
    private fun nameScore(query: List<SpokenWord>, nameWords: List<String>): Int {
        if (nameWords.isEmpty()) return 0
        var total = 0
        for (word in query) {
            val best = nameWords.maxOf { word.score(it) }
            if (best == 0) return 0
            total += best
        }
        return total
    }

    /** How close a saved name is when some spoken words match it, or nearly do. 0 = not at all. */
    private fun similarity(query: List<SpokenWord>, nameWords: List<String>): Int =
        query.sumOf { word -> nameWords.maxOfOrNull { word.nearScore(it) } ?: 0 }

    /** True for two words one consonant apart: "גולנברג", as heard, and the saved "גולדנברג". */
    private fun soundsNear(spoken: Set<String>, saved: Set<String>): Boolean =
        spoken.any { a -> saved.any { b -> minOf(a.length, b.length) >= MIN_NEAR_SOUND && oneEditApart(a, b) } }

    /** True when one added, dropped or changed letter turns [a] into [b]. */
    private fun oneEditApart(a: String, b: String): Boolean {
        val (short, long) = if (a.length <= b.length) a to b else b to a
        if (long.length - short.length > 1) return false
        val same = short.commonPrefixWith(long).length
        val rest = if (short.length == long.length) short.drop(same + 1) else short.drop(same)
        return long.drop(same + 1) == rest
    }

    /** Lower-case words without niqqud, punctuation or Hebrew final letters. */
    fun words(text: String): List<String> =
        Normalizer.normalize(text.lowercase(), Normalizer.Form.NFD)
            .filter { Character.getType(it) != Character.NON_SPACING_MARK.toInt() }
            .map { FINAL_LETTERS[it] ?: it }
            .joinToString("")
            .split(NOT_IN_WORDS)
            .filter { it.isNotEmpty() }

    private fun isHebrew(word: String): Boolean = word.any { it in 'א'..'ת' }

    /**
     * The consonants of a word as Latin letters, so Hebrew and English spellings meet. A single
     * ו can be a vowel (יוסי) or a v (אדוה), so a Hebrew word yields both readings; a doubled וו
     * is always a v (עדווה).
     */
    private fun sounds(word: String): Set<String> {
        if (isHebrew(word)) {
            return setOf(hebrewSound(word, vavAsV = false), hebrewSound(word, vavAsV = true))
        }
        return setOf(latinSound(word))
    }

    private fun hebrewSound(word: String, vavAsV: Boolean): String =
        collapse(
            word.mapIndexed { i, letter ->
                when {
                    letter != 'ו' -> HEBREW_SOUNDS[letter] ?: ""
                    vavAsV || word.getOrNull(i - 1) == 'ו' || word.getOrNull(i + 1) == 'ו' -> "b"
                    else -> ""
                }
            }.joinToString(""),
        )

    private fun latinSound(word: String): String {
        var text = word
        LATIN_DIGRAPHS.forEach { (from, to) -> text = text.replace(from, to) }
        return collapse(text.map { LATIN_SOUNDS[it] ?: "" }.joinToString(""))
    }

    /** Doubled letters sound like one (עדווה, Yossi). */
    private fun collapse(sound: String): String = sound.replace(DOUBLED, "$1")

    private val NOT_IN_WORDS = Regex("[^\\p{L}\\p{N}]+")
    private val DOUBLED = Regex("(.)\\1+")

    private val FINAL_LETTERS = mapOf('ך' to 'כ', 'ם' to 'מ', 'ן' to 'נ', 'ף' to 'פ', 'ץ' to 'צ')

    // Vowel letters (א ה ע י) carry no consonant; letters that sound alike share one symbol.
    private val HEBREW_SOUNDS = mapOf(
        'ב' to "b", 'ג' to "g", 'ד' to "d", 'ז' to "z", 'ח' to "k", 'ט' to "t", 'כ' to "k", 'ל' to "l",
        'מ' to "m", 'נ' to "n", 'ס' to "s", 'פ' to "p", 'צ' to "s", 'ק' to "k", 'ר' to "r", 'ש' to "s", 'ת' to "t",
    )
    private val LATIN_DIGRAPHS = listOf("sh" to "s", "ch" to "k", "kh" to "k", "tz" to "s", "ts" to "s", "ph" to "p", "th" to "t")
    private val LATIN_SOUNDS = mapOf(
        'b' to "b", 'v' to "b", 'w' to "b", 'g' to "g", 'j' to "g", 'd' to "d", 'z' to "z", 'k' to "k", 'c' to "k",
        'q' to "k", 'x' to "k", 't' to "t", 'l' to "l", 'm' to "m", 'n' to "n", 's' to "s", 'p' to "p", 'f' to "p", 'r' to "r",
    )
}
