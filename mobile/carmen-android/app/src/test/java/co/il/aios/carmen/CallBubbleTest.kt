package co.il.aios.carmen

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CallBubbleTest {

    @Test
    fun `the floating button shows while the call runs with its screen away`() {
        assertTrue(CallBubble.wanted(callActive = true, callScreenShown = false))
    }

    @Test
    fun `the floating button stays away on the call screen and after the call`() {
        assertFalse(CallBubble.wanted(callActive = true, callScreenShown = true))
        assertFalse(CallBubble.wanted(callActive = false, callScreenShown = false))
    }
}
