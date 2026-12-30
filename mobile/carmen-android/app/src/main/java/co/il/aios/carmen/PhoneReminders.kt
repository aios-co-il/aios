package co.il.aios.carmen

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import java.io.IOException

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

    fun add(text: String, atMillis: Long, kind: ReminderKind, sound: ReminderSound?): PhoneReminder = synchronized(LOCK) {
        val id = prefs.getInt(KEY_NEXT_ID, Notifications.FIRST_REMINDER_ID)
        val reminder = PhoneReminder(id, text, atMillis, kind, sound)
        // Set before it is stored, so a refused alarm leaves no reminder that never rings.
        schedule(reminder)
        runCatching { store(all() + reminder, nextId = id + 1) }.onFailure { alarms.cancel(alarmIntent(id)) }.getOrThrow()
        reminder
    }

    /** Takes the reminder off the list and returns it, or null when it is gone. */
    fun take(id: Int): PhoneReminder? = synchronized(LOCK) {
        val reminder = all().firstOrNull { it.id == id } ?: return null
        store(all() - reminder)
        alarms.cancel(alarmIntent(id))
        reminder
    }

    /**
     * Hands the reminder to [show] and then takes it off the list, so one that could not be shown
     * is kept. The lock covers both: a cancelled reminder is never shown after its cancellation.
     */
    fun ring(id: Int, show: (PhoneReminder) -> Unit) {
        synchronized(LOCK) {
            val reminder = all().firstOrNull { it.id == id } ?: return
            show(reminder)
            take(id)
        }
    }

    fun rescheduleAll() = synchronized(LOCK) { all().forEach(::schedule) }

    private fun schedule(reminder: PhoneReminder) =
        alarms.setAlarmClock(
            AlarmManager.AlarmClockInfo(reminder.atMillis, Notifications.openApp(app)),
            alarmIntent(reminder.id),
        )

    private fun alarmIntent(id: Int): PendingIntent =
        PendingIntent.getBroadcast(app, id, ReminderReceiver.ring(app, id), Notifications.IMMUTABLE)

    /** Writes to the disk now and throws when that fails, so no reminder is promised that a restart loses. */
    private fun store(reminders: List<PhoneReminder>, nextId: Int = prefs.getInt(KEY_NEXT_ID, Notifications.FIRST_REMINDER_ID)) {
        val before = prefs.getString(KEY_LIST, null)
        val editor = prefs.edit().putString(KEY_LIST, PhoneReminder.write(reminders)).putInt(KEY_NEXT_ID, nextId)
        if (editor.commit()) return
        // A failed commit still changes the list in memory: put it back, so it matches the disk and the alarms.
        prefs.edit().putString(KEY_LIST, before).apply()
        throw IOException("השמירה בטלפון נכשלה")
    }

    companion object {
        private const val PREFS = "carmen_reminders"
        private const val KEY_LIST = "list"
        private const val KEY_NEXT_ID = "next_id"
        private val LOCK = Any()
    }
}
