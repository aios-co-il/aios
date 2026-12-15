package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Test

class VoiceEnginesTest {
    private val choices = listOf(
        VoicePreference.Choice("yael", "יעל", "elevenlabs"),
        VoicePreference.Choice("dalit", "דלית", "elevenlabs"),
        VoicePreference.Choice("marin", "Marin", "openai"),
    )

    @Test
    fun enginesFollowTheListOrderOnce() {
        assertEquals(listOf("elevenlabs", "openai"), VoiceEngines.of(choices))
    }

    @Test
    fun voicesOfOneEngine() {
        assertEquals(listOf("yael", "dalit"), VoiceEngines.voicesOf(choices, "elevenlabs").map { it.id })
        assertEquals(listOf("marin"), VoiceEngines.voicesOf(choices, "openai").map { it.id })
    }
}
