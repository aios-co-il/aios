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
 * After a reboot Android does not allow an app to start the microphone from the background,
 * so when listening was on we post a notification and one tap resumes it.
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action !in REMINDER_ACTIONS) return
        // A refused alarm keeps the reminders stored and must not hide the listening prompt below.
        runCatching { PhoneReminders(context).rescheduleAll() }
            .onFailure { Log.w(TAG, "Setting the reminders again failed", it) }
        if (intent.action != Intent.ACTION_BOOT_COMPLETED || !ListeningPrefs.isEnabled(context)) return
        Notifications.createChannels(context)
        EventLog(context).record(EventLog.Event.BOOT_RESUME_PROMPT)
        context.getSystemService(NotificationManager::class.java)
            .notify(Notifications.RESUME_ID, Notifications.resume(context))
    }

    private companion object {
        const val TAG = "BootReceiver"
        val REMINDER_ACTIONS = setOf(
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED,
        )
    }
}
