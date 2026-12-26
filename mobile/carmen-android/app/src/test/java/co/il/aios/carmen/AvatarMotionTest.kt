package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AvatarMotionTest {
    @Test
    fun breathingStaysGentle() {
        for (step in 0..40) {
            val (scale, lift) = AvatarMotion.pose(step * 0.1, voice = 0f)
            assertTrue(scale in 0.98f..1.02f)
            assertTrue(lift in 0f..1.5f)
        }
    }

    @Test
    fun herVoiceOnlyNudgesHer() {
        val (quiet, quietLift) = AvatarMotion.pose(0.0, voice = 0f)
        val (loud, loudLift) = AvatarMotion.pose(0.0, voice = 1f)
        assertEquals(1f, quiet, 0.001f)
        assertEquals(1.008f, loud, 0.001f)
        assertTrue(loudLift - quietLift <= 1f)
        assertTrue(loudLift > quietLift)
    }
}
