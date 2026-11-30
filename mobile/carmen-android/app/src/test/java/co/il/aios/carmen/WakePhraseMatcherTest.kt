package co.il.aios.carmen

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WakePhraseMatcherTest {
    private val matcher = WakePhraseMatcher(minConfidence = 0.8)

    private fun words(vararg pairs: Pair<String, Double>) = pairs.map { RecognizedWord(it.first, it.second) }

    @Test
    fun `hey carmen with high confidence wakes`() {
        assertTrue(matcher.matches(words("hey" to 0.95, "carmen" to 0.9)))
    }

    @Test
    fun `hi carmen inside a longer result wakes`() {
        assertTrue(matcher.matches(words("[unk]" to 1.0, "hi" to 0.9, "carmen" to 0.85)))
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
    fun `hey mini me inside a longer result wakes`() {
        val heard = words("[unk]" to 1.0, "hey" to 0.9, "mini" to 1.0, "me" to 1.0, "[unk]" to 1.0)

        assertTrue(matcher.matches(heard))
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
        val grammar = WakePhraseMatcher.GRAMMAR

        listOf("hey carmen", "hi carmen", "hey mini me", "hi mini me", "mommy", "many", "[unk]").forEach {
            assertTrue("grammar lacks $it", grammar.contains("\"$it\""))
        }
        assertTrue(grammar.startsWith("[\"") && grammar.endsWith("\"[unk]\"]"))
    }
}
