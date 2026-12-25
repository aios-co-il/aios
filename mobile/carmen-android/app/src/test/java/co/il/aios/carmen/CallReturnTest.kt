package co.il.aios.carmen

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CallReturnTest {

    @Test
    fun `opening the app during a call goes back to the call`() {
        listOf(
            CarmenSession.State.ACKNOWLEDGING,
            CarmenSession.State.CONNECTING,
            CarmenSession.State.LISTENING,
            CarmenSession.State.THINKING,
            CarmenSession.State.SPEAKING,
        ).forEach { assertTrue(CallReturn.opensCall(it)) }
    }

    @Test
    fun `after the call the app stays on the chat`() {
        assertFalse(CallReturn.opensCall(CarmenSession.State.ENDED))
    }
}
