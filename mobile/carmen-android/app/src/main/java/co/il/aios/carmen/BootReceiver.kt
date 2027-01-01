package co.il.aios.carmen

import android.app.AlarmManager
import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

/**
 * After a reboot, an app update or the return of the exact-alarm permission (Android 12), the
 * phone's reminders are set again ([PhoneReminders]).
 *
 * A reboot and an app update also stop listening, and Android does not allow an app to start the
 * microphone from the background, so when listening was on we post a notification and one tap
 * resumes it.
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action !in REMINDER_ACTIONS) return
        val rang = runCatching { showRungWhileLocked(context) }
            .onFailure { Log.w(TAG, "Showing the reminders that rang before the unlock failed", it) }
            .getOrDefault(false)
        // A refused alarm keeps the reminders stored and must not hide the listening prompt below.
        runCatching { PhoneReminders(context).rescheduleAll() }
            .onFailure { Log.w(TAG, "Setting the reminders again failed", it) }
        // A ring asked for while the phone was off may be due before the next regular sync.
        RingSyncReceiver.syncNow(context)
        val stopped = WakeWordService.status == WakeWordService.Status.STOPPED
        if (!stopped || !asksToResume(intent.action, ListeningPrefs.isEnabled(context))) return
        Notifications.createChannels(context)
        EventLog(context).record(EventLog.Event.BOOT_RESUME_PROMPT)
        context.getSystemService(NotificationManager::class.java)
            .notify(Notifications.RESUME_ID, Notifications.resume(context, silent = rang))
    }

    /**
     * A reminder that rang before the unlock showed no text; now it does, without ringing again.
     * Returns whether there was one: a sound right after it would pass for the reminder ringing again.
     */
    private fun showRungWhileLocked(context: Context): Boolean {
        val reminders = PhoneReminders(context)
        val manager = context.getSystemService(NotificationManager::class.java)
        val rang = LockedRings(context).takeRang()
        rang.forEach { id ->
            reminders.ring(id) { manager.notify(id, Notifications.reminder(context, it, silent = true)) }
        }
        return rang.isNotEmpty()
    }

    internal companion object {
        private const val TAG = "BootReceiver"

        /** What stops listening without the user having turned it off. */
        private val STOPS_LISTENING = setOf(Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED)
        private val REMINDER_ACTIONS =
            STOPS_LISTENING + AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED

        /** Whether [action] calls for the tap that resumes listening, when the user has it on. */
        fun asksToResume(action: String?, listeningOn: Boolean): Boolean = listeningOn && action in STOPS_LISTENING
    }
}
