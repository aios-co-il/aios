package co.il.aios.carmen

import android.app.AlarmManager
import android.content.Intent
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** When the phone shows the notification whose tap resumes listening. */
class BootReceiverTest {

    @Test
    fun `an app update asks to resume listening, as a reboot does`() {
        assertTrue(BootReceiver.asksToResume(Intent.ACTION_MY_PACKAGE_REPLACED, listeningOn = true))
        assertTrue(BootReceiver.asksToResume(Intent.ACTION_BOOT_COMPLETED, listeningOn = true))
    }

    @Test
    fun `listening that the user turned off stays off without a word`() {
        assertFalse(BootReceiver.asksToResume(Intent.ACTION_MY_PACKAGE_REPLACED, listeningOn = false))
        assertFalse(BootReceiver.asksToResume(Intent.ACTION_BOOT_COMPLETED, listeningOn = false))
    }

    @Test
    fun `the return of the exact-alarm permission is no reason to ask`() {
        val action = AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED

        assertFalse(BootReceiver.asksToResume(action, listeningOn = true))
    }
}
