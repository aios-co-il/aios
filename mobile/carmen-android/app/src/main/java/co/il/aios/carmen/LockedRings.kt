package co.il.aios.carmen

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.os.UserManager
import androidx.core.content.edit

/**
 * Rings the reminders of a phone that restarted and was not unlocked yet, when [PhoneReminders] is
 * still closed. [LockedRingReceiver] runs it; after the unlock [BootReceiver] takes over.
 */
class LockedRings(context: Context) {
    private val app = context.applicationContext
    private val prefs = app.createDeviceProtectedStorageContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** Keeps the times and sounds of [reminders], for a restart. */
    fun keep(reminders: List<PhoneReminder>) {
        val rings = reminders.map { LockedRing(it.id, it.atMillis, ReminderSounds.of(app, it)) }
        prefs.edit { putString(KEY_RINGS, LockedRing.write(rings)) }
    }

    /** After a restart; one whose time passed meanwhile rings at once. */
    fun schedule() {
        val alarms = app.getSystemService(AlarmManager::class.java)
        LockedRing.waiting(rings(), rang()).forEach { ring ->
            val alarm = PendingIntent.getBroadcast(app, ring.id, LockedRingReceiver.ring(app, ring.id), Notifications.IMMUTABLE)
            alarms.setAlarmClock(AlarmManager.AlarmClockInfo(ring.atMillis, null), alarm)
        }
    }

    fun ring(id: Int, show: (LockedRing) -> Unit) {
        val ring = rings().firstOrNull { it.id == id } ?: return
        show(ring)
        prefs.edit(commit = true) { putStringSet(KEY_RANG, rang() + id.toString()) }
    }

    /** The ids that rang before the unlock, once. */
    fun takeRang(): List<Int> = rang().mapNotNull { it.toIntOrNull() }.also { prefs.edit(commit = true) { remove(KEY_RANG) } }

    private fun rings(): List<LockedRing> = LockedRing.parse(prefs.getString(KEY_RINGS, null))

    private fun rang(): Set<String> = prefs.getStringSet(KEY_RANG, null).orEmpty()

    companion object {
        private const val PREFS = "carmen_locked_rings"
        private const val KEY_RINGS = "rings"
        private const val KEY_RANG = "rang"

        /** Whether the phone was unlocked since it started; before that only this file's storage is open. */
        fun isPhoneOpen(context: Context): Boolean = context.getSystemService(UserManager::class.java).isUserUnlocked
    }
}
