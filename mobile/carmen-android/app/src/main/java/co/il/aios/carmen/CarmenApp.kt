package co.il.aios.carmen

import android.app.Application
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter

/** Sets the picked dark or light mode before any screen opens, and keeps the rings asked for elsewhere in step. */
class CarmenApp : Application() {

    override fun onCreate() {
        super.onCreate()
        if (LockedRings.isPhoneOpen(this)) start() else startAfterUnlock()
    }

    private fun start() {
        AppColorMode.stored(this).apply()
        RingSyncReceiver.start(this)
    }

    /** Started for [LockedRingReceiver] after a restart: what [start] reads is closed until the unlock. */
    private fun startAfterUnlock() {
        val unlocked = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                unregisterReceiver(this)
                start()
            }
        }
        registerReceiver(unlocked, IntentFilter(Intent.ACTION_USER_UNLOCKED))
    }
}
