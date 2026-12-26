package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CallFrameGlowTest {

    @Test
    fun followsHerVoiceWhileSpeakingAndTheCallerWhileListening() {
        assertEquals(0.8f, CallFrameGlow.target(CarmenSession.State.SPEAKING, 0.8f, 0.2f, muted = false))
        assertEquals(0.2f, CallFrameGlow.target(CarmenSession.State.LISTENING, 0.8f, 0.2f, muted = false))
        assertEquals(0f, CallFrameGlow.target(CarmenSession.State.LISTENING, 0.8f, 0.2f, muted = true))
        assertEquals(0f, CallFrameGlow.target(CarmenSession.State.THINKING, 0.8f, 0.2f, muted = false))
    }

    @Test
    fun louderIsBrighterAndAnEndedCallShowsNothing() {
        val quiet = CallFrameGlow.alpha(CarmenSession.State.SPEAKING, 0f, 0.0)
        val loud = CallFrameGlow.alpha(CarmenSession.State.SPEAKING, 1f, 0.0)
        assertTrue(loud > quiet)
        assertTrue(quiet > 0.2f)
        assertEquals(0f, CallFrameGlow.alpha(CarmenSession.State.ENDED, 1f, 0.0))
    }

    @Test
    fun alwaysVisibleWhileTheCallRuns() {
        for (state in CarmenSession.State.values().filter { it != CarmenSession.State.ENDED }) {
            for (t in 0..20) assertTrue(CallFrameGlow.alpha(state, 0f, t / 4.0) in 0.15f..1f)
        }
    }
}
