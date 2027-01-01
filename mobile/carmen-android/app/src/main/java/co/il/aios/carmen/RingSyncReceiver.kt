package co.il.aios.carmen

import android.app.Activity
import android.app.AlarmManager
import android.app.Application
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.util.Log
import kotlin.concurrent.thread

/** Runs [RingSync] every [INTERVAL_MS], also in Android's idle mode, where it may space the runs out. */
class RingSyncReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val app = context.applicationContext
        schedule(app)
        val pending = goAsync()
        thread(name = "ring-sync") {
            try {
                RingSync(app).run()
            } catch (e: Exception) {
                Log.w(TAG, "The ring sync failed", e)
            } finally {
                pending.finish()
            }
        }
    }

    /** A screen that opens, also right after sign-in or a calendar permission, syncs at once. */
    private class OnScreen : Application.ActivityLifecycleCallbacks {
        override fun onActivityResumed(activity: Activity) {
            if (!RingSync(activity).isFresh(System.currentTimeMillis())) syncNow(activity)
        }

        override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?) = Unit
        override fun onActivityStarted(activity: Activity) = Unit
        override fun onActivityPaused(activity: Activity) = Unit
        override fun onActivityStopped(activity: Activity) = Unit
        override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle) = Unit
        override fun onActivityDestroyed(activity: Activity) = Unit
    }

    companion object {
        private const val TAG = "RingSyncReceiver"
        private const val INTERVAL_MS = 5 * 60_000L

        /** Called when the app's process starts: an open, a restart of the phone, an update or an alarm. */
        fun start(app: Application) {
            app.registerActivityLifecycleCallbacks(OnScreen())
            schedule(app)
        }

        fun syncNow(context: Context) = context.sendBroadcast(intent(context))

        /** Sets the next run. A signed-out phone has nothing to fetch; opening the app starts it again. */
        private fun schedule(context: Context) {
            if (!AiosAccount(context).isReady) return
            val next = PendingIntent.getBroadcast(context, 0, intent(context), Notifications.IMMUTABLE)
            val at = System.currentTimeMillis() + INTERVAL_MS
            val alarms = context.getSystemService(AlarmManager::class.java)
            runCatching { alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, next) }.onFailure {
                // Android 12 can refuse exact alarms; an inexact one still comes.
                Log.w(TAG, "An exact sync alarm was refused", it)
                alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, next)
            }
        }

        private fun intent(context: Context): Intent = Intent(context, RingSyncReceiver::class.java)
    }
}
