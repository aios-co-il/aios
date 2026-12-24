package co.il.aios.carmen

import android.media.AudioManager
import org.junit.Assert.assertEquals
import org.junit.Test

class PhoneCallHoldTest {

    @Test
    fun `a ringing or answered phone call mutes the conversation`() {
        assertEquals(PhoneCallHold.Step.HOLD, PhoneCallHold.next(AudioManager.MODE_RINGTONE, held = false, muted = false))
        assertEquals(PhoneCallHold.Step.HOLD, PhoneCallHold.next(AudioManager.MODE_IN_CALL, held = false, muted = false))
    }

    @Test
    fun `the phone call's end unmutes only what the phone call muted`() {
        assertEquals(PhoneCallHold.Step.RESUME, PhoneCallHold.next(AudioManager.MODE_NORMAL, held = true, muted = true))
        assertEquals(PhoneCallHold.Step.NONE, PhoneCallHold.next(AudioManager.MODE_NORMAL, held = false, muted = true))
    }

    @Test
    fun `the conversation's own audio mode changes nothing`() {
        assertEquals(PhoneCallHold.Step.NONE, PhoneCallHold.next(AudioManager.MODE_IN_COMMUNICATION, held = false, muted = false))
        assertEquals(PhoneCallHold.Step.NONE, PhoneCallHold.next(AudioManager.MODE_IN_CALL, held = true, muted = true))
    }
}
