package co.il.aios.carmen

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.content.edit
import java.time.Instant
import java.time.ZoneId

/**
 * The reminders kept on this phone. Each is an exact alarm that opens [ReminderReceiver], so it
 * rings with the app closed and without a network. Android drops alarms on a restart, so
 * [BootReceiver] sets them again; one whose time passed meanwhile rings then. Like the phone's own
 * alarms they stay after a sign-out, which an expired session can also cause.
 */
class PhoneReminders(context: Context) {
    private val app = context.applicationContext
    private val prefs = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private val alarms = app.getSystemService(AlarmManager::class.java)

    fun all(): List<PhoneReminder> = PhoneReminder.parse(prefs.getString(KEY_LIST, null)).sortedBy { it.atMillis }

    fun add(text: String, atMillis: Long): PhoneReminder = synchronized(LOCK) {
        val id = prefs.getInt(KEY_NEXT_ID, Notifications.FIRST_REMINDER_ID)
        val reminder = PhoneReminder(id, text, atMillis)
        // Set before it is stored, so a refused alarm leaves no reminder that never rings.
        schedule(reminder)
        prefs.edit { putInt(KEY_NEXT_ID, id + 1) }
        store(all() + reminder)
        reminder
    }

    /** Takes the reminder off the list and returns it, or null when it is gone. */
    fun take(id: Int): PhoneReminder? = synchronized(LOCK) {
        val reminder = all().firstOrNull { it.id == id } ?: return null
        alarms.cancel(alarmIntent(id))
        store(all() - reminder)
        reminder
    }

    fun rescheduleAll() = synchronized(LOCK) { all().forEach(::schedule) }

    private fun schedule(reminder: PhoneReminder) =
        alarms.setAlarmClock(
            AlarmManager.AlarmClockInfo(reminder.atMillis, Notifications.openApp(app)),
            alarmIntent(reminder.id),
        )

    private fun alarmIntent(id: Int): PendingIntent =
        PendingIntent.getBroadcast(app, id, ReminderReceiver.ring(app, id), Notifications.IMMUTABLE)

    private fun store(reminders: List<PhoneReminder>) =
        prefs.edit(commit = true) { putString(KEY_LIST, PhoneReminder.write(reminders)) }

    companion object {
        private const val PREFS = "carmen_reminders"
        private const val KEY_LIST = "list"
        private const val KEY_NEXT_ID = "next_id"
        private val LOCK = Any()

        fun spokenTime(reminder: PhoneReminder): String =
            ReminderTime.spoken(Instant.ofEpochMilli(reminder.atMillis).atZone(ZoneId.systemDefault()))
    }
}
