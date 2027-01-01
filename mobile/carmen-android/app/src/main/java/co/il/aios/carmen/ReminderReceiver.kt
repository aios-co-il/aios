package co.il.aios.carmen

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import android.widget.Toast
import kotlin.concurrent.thread

/** Rings a reminder when its alarm comes, and sets it again when the user taps "עוד 10 דקות". */
class ReminderReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getIntExtra(EXTRA_ID, 0)
        val reminders = PhoneReminders(context)
        val manager = context.getSystemService(NotificationManager::class.java)
        when (intent.action) {
            ACTION_RING -> {
                val pending = goAsync()
                thread(name = "reminder-ring") {
                    runCatching { ring(context.applicationContext, id) }
                        .onFailure { Log.w(TAG, "Ringing a reminder failed", it) }
                    pending.finish()
                }
            }
            ACTION_SNOOZE -> {
                val text = intent.getStringExtra(EXTRA_TEXT) ?: return
                val kind = ReminderKind.of(intent.getStringExtra(EXTRA_KIND))
                val sound = ReminderSound.of(intent.getStringExtra(EXTRA_SOUND))
                // A refused alarm leaves the notification, so the user can try again.
                runCatching { reminders.add(text, System.currentTimeMillis() + SNOOZE_MS, kind, sound) }
                    .onSuccess { manager.cancel(id) }
                    .onFailure {
                        Log.w(TAG, "Snoozing a reminder failed", it)
                        Toast.makeText(context, R.string.reminder_snooze_failed, Toast.LENGTH_LONG).show()
                    }
            }
        }
    }

    private fun ring(context: Context, id: Int) {
        val reminders = PhoneReminders(context)
        val sync = RingSync(context)
        if (reminders.all().any { it.id == id && it.isFromServer }) sync.runWithin(CHECK_MS)
        reminders.ring(id) { reminder ->
            // A meeting cancelled or moved since the last sync doesn't ring.
            if (sync.stillWanted(reminder, System.currentTimeMillis())) {
                context.getSystemService(NotificationManager::class.java)
                    .notify(id, Notifications.reminder(context, reminder))
            }
        }
    }

    companion object {
        private const val TAG = "ReminderReceiver"
        private const val ACTION_RING = "co.il.aios.carmen.REMINDER_RING"
        private const val ACTION_SNOOZE = "co.il.aios.carmen.REMINDER_SNOOZE"
        private const val EXTRA_ID = "id"
        private const val EXTRA_TEXT = "text"
        private const val EXTRA_KIND = "kind"
        private const val EXTRA_SOUND = "sound"
        private const val SNOOZE_MS = 10 * 60 * 1000L

        /** How long a ring may wait for the server; Android allows a receiver about ten seconds. */
        private const val CHECK_MS = 3_000L

        fun ring(context: Context, id: Int): Intent = intent(context, ACTION_RING, id)

        fun snooze(context: Context, reminder: PhoneReminder): Intent =
            intent(context, ACTION_SNOOZE, reminder.id).putExtra(EXTRA_TEXT, reminder.text)
                .putExtra(EXTRA_KIND, reminder.kind.key).putExtra(EXTRA_SOUND, reminder.sound?.key)

        private fun intent(context: Context, action: String, id: Int): Intent =
            Intent(context, ReminderReceiver::class.java).setAction(action).putExtra(EXTRA_ID, id)
    }
}
