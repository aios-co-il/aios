package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class TalkingMouthTest {
    private val smile = TalkingMouth.Spot(0.5f, 0.5f, 0.06f, 0.012f)

    @Test
    fun aBarelyOpenMouthStillCoversTheSmile() {
        val (width, height) = TalkingMouth.size(smile, 0f)
        assertEquals(smile.width, width, 0.0001f)
        assertTrue(height >= smile.height * 1.6f)
    }

    @Test
    fun theMouthOpensWithTheVoice() {
        val (_, quiet) = TalkingMouth.size(smile, 0.2f)
        val (_, loud) = TalkingMouth.size(smile, 1f)
        assertTrue(loud > quiet)
    }

    @Test
    fun itOpensAtOnceAndClosesSoftly() {
        val opened = TalkingMouth.follow(0f, 1f)
        val closing = TalkingMouth.follow(1f, 0f)
        assertTrue(opened > 0.5f)
        assertTrue(closing > 0.5f)
    }
}
