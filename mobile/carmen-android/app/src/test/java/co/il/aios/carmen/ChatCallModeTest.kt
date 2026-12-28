package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ChatCallModeTest {

    @Test
    fun `the call bar stays for every state of a running call`() {
        CarmenSession.State.entries.filter { it != CarmenSession.State.ENDED }
            .forEach { assertTrue(ChatCallMode.inCall(it)) }
    }

    @Test
    fun `the chat goes back to normal when the call ends`() {
        assertFalse(ChatCallMode.inCall(CarmenSession.State.ENDED))
    }

    @Test
    fun `listening shows its own line`() {
        assertEquals(R.string.state_listening, ChatCallMode.stateText(CarmenSession.State.LISTENING))
    }
}
