package co.il.aios.carmen

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

/** Sets and rings [LockedRings] between a restart of the phone and its first unlock. */
class LockedRingReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        // After the unlock the full reminder rings by its own alarm (ReminderReceiver).
        if (LockedRings.isPhoneOpen(context)) return
        runCatching {
            when (intent.action) {
                Intent.ACTION_LOCKED_BOOT_COMPLETED -> LockedRings(context).schedule()
                ACTION_RING -> LockedRings(context).ring(intent.getIntExtra(EXTRA_ID, 0)) { ring ->
                    context.getSystemService(NotificationManager::class.java)
                        .notify(ring.id, Notifications.lockedReminder(context, ring))
                }
            }
        }.onFailure { Log.w(TAG, "A ring before the unlock failed", it) }
    }

    companion object {
        private const val TAG = "LockedRingReceiver"
        private const val ACTION_RING = "co.il.aios.carmen.LOCKED_RING"
        private const val EXTRA_ID = "id"

        fun ring(context: Context, id: Int): Intent =
            Intent(context, LockedRingReceiver::class.java).setAction(ACTION_RING).putExtra(EXTRA_ID, id)
    }
}
