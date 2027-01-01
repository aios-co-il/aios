package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class WakePhraseMatcherTest {
    private val matcher = WakePhraseMatcher(minConfidence = 0.8)

    /** Words said in one breath, each 0.3 s long. */
    private fun words(vararg pairs: Pair<String, Double>) =
        pairs.mapIndexed { i, (word, confidence) -> RecognizedWord(word, confidence, start = i * 0.3, end = (i + 1) * 0.3) }

    /** The same words with a pause of [seconds] before word [at]. */
    private fun List<RecognizedWord>.pauseBefore(at: Int, seconds: Double) =
        mapIndexed { i, word -> if (i < at) word else word.copy(start = word.start + seconds, end = word.end + seconds) }

    @Test
    fun `hey carmen with high confidence wakes`() {
        assertTrue(matcher.matches(words("hey" to 0.95, "carmen" to 0.9)))
    }

    @Test
    fun `a phrase in the middle of speech does not wake`() {
        assertFalse(matcher.matches(words("[unk]" to 1.0, "hi" to 1.0, "carmen" to 1.0)))
        assertFalse(matcher.matches(words("[unk]" to 1.0, "hey" to 1.0, "lilo" to 1.0, "show" to 1.0, "matt" to 1.0)))
    }

    @Test
    fun `a phrase after a pause wakes`() {
        assertTrue(matcher.matches(words("[unk]" to 1.0, "hi" to 0.9, "carmen" to 0.85).pauseBefore(1, 0.4)))
    }

    @Test
    fun `a request said right after the phrase still wakes`() {
        assertTrue(matcher.matches(words("hey" to 1.0, "carmen" to 1.0, "[unk]" to 1.0)))
    }

    @Test
    fun `words said far apart are not one phrase`() {
        assertFalse(matcher.matches(words("hey" to 1.0, "carmen" to 1.0).pauseBefore(1, 0.8)))
    }

    @Test
    fun `the app itself asks for high confidence`() {
        assertFalse(WakePhraseMatcher().matches(words("hey" to 0.95, "carmen" to 0.85)))
        assertTrue(WakePhraseMatcher().matches(words("hey" to 0.95, "carmen" to 0.92)))
    }

    @Test
    fun `carmen alone does not wake`() {
        assertFalse(matcher.matches(words("carmen" to 1.0)))
    }

    @Test
    fun `look-alike names do not wake`() {
        assertFalse(matcher.matches(words("hey" to 1.0, "carmel" to 1.0)))
        assertFalse(matcher.matches(words("hey" to 1.0, "karen" to 1.0)))
    }

    @Test
    fun `low confidence on either word does not wake`() {
        assertFalse(matcher.matches(words("hey" to 0.5, "carmen" to 0.99)))
        assertFalse(matcher.matches(words("hey" to 0.99, "carmen" to 0.6)))
    }

    @Test
    fun `words in the wrong order do not wake`() {
        assertFalse(matcher.matches(words("carmen" to 1.0, "hey" to 1.0)))
    }

    @Test
    fun `empty result does not wake`() {
        assertFalse(matcher.matches(emptyList()))
    }

    @Test
    fun `hey mini me and hi mini me wake`() {
        assertTrue(matcher.matches(words("hey" to 0.95, "mini" to 0.9, "me" to 0.85)))
        assertTrue(matcher.matches(words("hi" to 1.0, "mini" to 1.0, "me" to 1.0)))
    }

    @Test
    fun `hey mini me between pauses wakes`() {
        val heard = words("[unk]" to 1.0, "hey" to 0.9, "mini" to 1.0, "me" to 1.0, "[unk]" to 1.0)

        assertTrue(matcher.matches(heard.pauseBefore(1, 0.5)))
    }

    @Test
    fun `part of mini me does not wake`() {
        assertFalse(matcher.matches(words("hey" to 1.0, "mini" to 1.0)))
        assertFalse(matcher.matches(words("hey" to 1.0, "me" to 1.0)))
        assertFalse(matcher.matches(words("mini" to 1.0, "me" to 1.0)))
    }

    @Test
    fun `low confidence on any word of hey mini me does not wake`() {
        assertFalse(matcher.matches(words("hey" to 0.7, "mini" to 1.0, "me" to 1.0)))
        assertFalse(matcher.matches(words("hey" to 1.0, "mini" to 0.79, "me" to 1.0)))
        assertFalse(matcher.matches(words("hey" to 1.0, "mini" to 1.0, "me" to 0.5)))
    }

    @Test
    fun `look-alikes of mini me do not wake`() {
        assertFalse(matcher.matches(words("hey" to 1.0, "many" to 1.0, "me" to 1.0)))
        assertFalse(matcher.matches(words("hey" to 1.0, "mommy" to 1.0)))
        assertFalse(matcher.matches(words("hi" to 1.0, "me" to 1.0, "me" to 1.0)))
        assertFalse(matcher.matches(words("hey" to 1.0, "mimi" to 1.0)))
    }

    @Test
    fun `mini me words out of order or split do not wake`() {
        assertFalse(matcher.matches(words("hey" to 1.0, "me" to 1.0, "mini" to 1.0)))
        assertFalse(matcher.matches(words("mini" to 1.0, "me" to 1.0, "hey" to 1.0)))
        assertFalse(matcher.matches(words("hey" to 1.0, "mini" to 1.0, "[unk]" to 1.0, "me" to 1.0)))
    }

    @Test
    fun `grammar holds both wake phrases, the decoys and unk`() {
        val grammar = matcher.grammar

        listOf("hey carmen", "hi carmen", "hey mini me", "hi mini me", "mommy", "many", "[unk]").forEach {
            assertTrue("grammar lacks $it", grammar.contains("\"$it\""))
        }
        assertTrue(grammar.startsWith("[\"") && grammar.endsWith("\"[unk]\"]"))
    }

    @Test
    fun `the whole lilo phrase wakes the lilo project`() {
        assertEquals("לילו", matcher.match(words("hey" to 0.9, "lilo" to 0.9, "show" to 0.9, "matt" to 0.9))?.projectWord)
        assertEquals("לילו", matcher.match(words("hi" to 1.0, "lilo" to 0.85, "show" to 1.0, "matt" to 0.5))?.projectWord)
    }

    @Test
    fun `carmen and mini me wake carmen herself`() {
        assertNull(matcher.match(words("hey" to 1.0, "carmen" to 1.0))?.projectWord)
        assertTrue(matcher.matches(words("hey" to 1.0, "mini" to 1.0, "me" to 1.0)))
        assertNull(matcher.match(words("hey" to 1.0, "mini" to 1.0, "me" to 1.0))?.projectWord)
    }

    @Test
    fun `lilo's name alone, or with something else after it, does not wake`() {
        assertNull(matcher.match(words("hey" to 1.0, "lilo" to 1.0)))
        assertNull(matcher.match(words("hi" to 1.0, "lilo" to 1.0, "[unk]" to 1.0)))
        // "היי לילו, שמעת אותי?"
        assertNull(matcher.match(words("hi" to 1.0, "lilo" to 1.0, "show" to 1.0, "matt" to 1.0, "[unk]" to 1.0)))
    }

    @Test
    fun `a greeting heard as half hey and half hi still opens a whole phrase, but not a name alone`() {
        assertNotNull(matcher.match(words("hi" to 0.5, "lilo" to 1.0, "show" to 1.0, "matt" to 1.0)))
        assertNull(matcher.match(words("hi" to 0.5, "carmen" to 1.0)))
        assertNull(matcher.match(words("hi" to 0.3, "lilo" to 1.0, "show" to 1.0, "matt" to 1.0)))
    }

    @Test
    fun `look-alikes and parts of lilo do not wake`() {
        assertNull(matcher.match(words("hello" to 1.0)))
        assertNull(matcher.match(words("hey" to 1.0, "lily" to 1.0)))
        assertNull(matcher.match(words("lilo" to 1.0)))
        assertNull(matcher.match(words("hey" to 1.0, "lilo" to 0.55, "show" to 1.0, "matt" to 1.0)))
    }

    @Test
    fun `grammar holds the lilo phrases and their decoys`() {
        listOf("hey lilo", "hi lilo show matt", "hello", "lily").forEach {
            assertTrue("grammar lacks $it", matcher.grammar.contains("\"$it\""))
        }
        assertFalse("a second spelling takes confidence from lilo", matcher.grammar.contains("lee low"))
        assertFalse("some voices saying לילו land on lulu", matcher.grammar.contains("lulu"))
    }

    @Test
    fun `names that sound like lilo have the whole phrase to land on, and do not wake`() {
        listOf("lila", "lior", "milo", "hila", "elon", "at low").forEach { name ->
            assertTrue("grammar lacks $name", matcher.grammar.contains("\"hey $name show matt\""))
            assertNull(matcher.match("hey $name show matt".split(" ").map { it to 1.0 }.toTypedArray().let { words(*it) }))
        }
        assertFalse(zumiApp.grammar.contains("lila"))
    }

    @Test
    fun `lilo said fast wakes although her sound-alikes take some of the confidence`() {
        assertNotNull(WakePhraseMatcher().match(words("hey" to 1.0, "lilo" to 0.73, "show" to 1.0, "matt" to 1.0)))
    }

    @Test
    fun `zumi's name and her app's phrase do not wake the shared app`() {
        listOf("hey zoomie", "hi zoo me", "hey zoomie show matt", "hi zoo me show matt").forEach { said ->
            val heard = words(*said.split(" ").map { it to 1.0 }.toTypedArray())
            assertNull(said, matcher.match(heard))
            assertNull("$said over music", matcher.match(heard, musicPlaying = true))
        }
    }

    @Test
    fun `look-alikes of zumi do not wake`() {
        listOf("zoom", "zombie", "zoo").forEach { name ->
            assertNull(matcher.match(words("hey" to 1.0, name to 1.0)))
            assertNull(zumiApp.match(words("hey" to 1.0, name to 1.0, "show" to 1.0, "matt" to 1.0)))
        }
    }

    private val zumiApp = WakePhraseMatcher(minConfidence = 0.8, names = WakePhraseMatcher.namesFor("zumi"))

    @Test
    fun `zumi's own app wakes to the whole phrase`() {
        assertTrue(zumiApp.matches(words("hey" to 1.0, "zoomie" to 0.9, "show" to 0.9, "matt" to 0.9)))
        assertTrue(zumiApp.matches(words("hi" to 1.0, "zoo" to 0.9, "me" to 0.9, "show" to 0.9, "matt" to 0.9)))
    }

    @Test
    fun `the last word may be heard less clearly, the name may not`() {
        assertTrue(zumiApp.matches(words("hey" to 1.0, "zoomie" to 0.9, "show" to 0.9, "matt" to 0.5)))
        assertFalse(zumiApp.matches(words("hey" to 1.0, "zoomie" to 1.0, "show" to 0.65, "matt" to 1.0)))
        assertFalse(zumiApp.matches(words("hey" to 1.0, "zoomie" to 0.6, "show" to 1.0, "matt" to 1.0)))
        assertFalse(zumiApp.matches(words("hey" to 1.0, "zoomie" to 0.9, "show" to 0.9, "matt" to 0.3)))
    }

    @Test
    fun `a sentence that goes on after the phrase does not wake, words after a pause do not matter`() {
        val heard = words("hi" to 1.0, "zoo" to 1.0, "me" to 1.0, "show" to 1.0, "matt" to 1.0, "[unk]" to 1.0)
        assertFalse(zumiApp.matches(heard))
        assertTrue(zumiApp.matches(heard.pauseBefore(5, 0.4)))
    }

    @Test
    fun `zumi's name without the whole phrase does not wake her own app`() {
        assertFalse(zumiApp.matches(words("zoomie" to 1.0)))
        assertFalse(zumiApp.matches(words("hey" to 1.0, "zoomie" to 1.0)))
        assertFalse(zumiApp.matches(words("hey" to 1.0, "zoo" to 1.0, "me" to 1.0, "[unk]" to 1.0)))
        assertFalse(zumiApp.matches(words("zoomie" to 1.0, "show" to 1.0, "matt" to 1.0)))
        assertFalse(zumiApp.matches(words("hey" to 1.0, "zoomie" to 1.0, "show" to 1.0)))
    }

    @Test
    fun `no other name wakes zumi's own app, and the other apps keep theirs`() {
        assertFalse(zumiApp.matches(words("hey" to 1.0, "carmen" to 1.0)))
        assertFalse(zumiApp.matches(words("hey" to 1.0, "lilo" to 1.0)))
        assertEquals(WakePhraseMatcher.WAKE_NAMES, WakePhraseMatcher.namesFor(""))
    }

    @Test
    fun `zumi's grammar holds the name alone, so it is not heard as the whole phrase`() {
        listOf("hey zoomie", "hey zoomie show matt", "hi zoo me show matt", "[unk]").forEach {
            assertTrue("grammar lacks $it", zumiApp.grammar.contains("\"$it\""))
        }
    }
}
