package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class HeardVoiceTest {
    private fun chunk(amplitude: Int, samples: Int = 160): ByteArray =
        ByteArray(samples * 2).also { bytes ->
            for (i in 0 until samples) {
                val value = if (i % 2 == 0) amplitude else -amplitude
                bytes[i * 2] = (value and 0xFF).toByte()
                bytes[i * 2 + 1] = (value shr 8).toByte()
            }
        }

    @Test
    fun aLongTurnKeepsTheCallAliveWhileTheUserSpeaks() {
        var now = 1_000L
        val heard = HeardVoice { now }
        heard.note(chunk(4_000))
        now += 44_000
        assertTrue(heard.within(45_000))
        now += 2_000
        assertFalse(heard.within(45_000))
    }

    @Test
    fun aQuietRoomIsNotSpeech() {
        val heard = HeardVoice { 5_000L }
        heard.note(chunk(100))
        assertFalse(heard.within(45_000))
    }

    @Test
    fun rmsOfAnEvenSquareWaveIsItsAmplitude() {
        assertEquals(4_000.0, HeardVoice.rms(chunk(4_000)), 0.5)
        assertEquals(0.0, HeardVoice.rms(ByteArray(0)), 0.0)
    }
}
