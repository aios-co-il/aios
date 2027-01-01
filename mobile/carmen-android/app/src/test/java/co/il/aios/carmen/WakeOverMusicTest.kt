package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** A wake phrase said while the phone plays a song, whose singing the recognizer hears as words around it. */
class WakeOverMusicTest {
    private val matcher = WakePhraseMatcher()
    private val zumiApp = WakePhraseMatcher(names = WakePhraseMatcher.namesFor(CarmenLook.ZUMI))

    /** Words with no silence between them, each heard at full confidence unless [confidence] says otherwise. */
    private fun heard(text: String, confidence: Double = 1.0) =
        text.split(" ").mapIndexed { i, word -> RecognizedWord(word, confidence, start = i * 0.3, end = (i + 1) * 0.3) }

    @Test
    fun `lilo's whole phrase wakes her project in the middle of a song`() {
        val words = heard("[unk] low hey lilo show matt zoo [unk]")

        assertFalse(matcher.matches(words))
        assertEquals(WakePhraseMatcher.LILO_PROJECT_WORD, matcher.match(words, musicPlaying = true)?.projectWord)
    }

    @Test
    fun `zumi's whole phrase wakes her app in the middle of a song`() {
        val words = heard("[unk] hi zoo me show matt [unk]")

        assertFalse(zumiApp.matches(words))
        assertTrue(zumiApp.matches(words, musicPlaying = true))
    }

    @Test
    fun `a short wake name still needs silence before it`() {
        assertFalse(matcher.matches(heard("[unk] hey carmen"), musicPlaying = true))
        assertFalse(matcher.matches(heard("[unk] hi mini me"), musicPlaying = true))
        assertTrue(matcher.matches(heard("hey carmen"), musicPlaying = true))
    }

    @Test
    fun `a song needs the whole phrase, heard as clearly as without one`() {
        assertFalse(matcher.matches(heard("[unk] hey lilo [unk]"), musicPlaying = true))
        assertFalse(matcher.matches(heard("[unk] hey lila show matt"), musicPlaying = true))
        assertFalse(matcher.matches(heard("[unk] hey lilo show matt", confidence = 0.55), musicPlaying = true))
    }
}
