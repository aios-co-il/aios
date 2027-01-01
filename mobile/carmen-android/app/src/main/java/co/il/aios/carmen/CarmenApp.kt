package co.il.aios.carmen

import android.app.Application

/** Sets the picked dark or light mode before any screen opens, and keeps the rings asked for elsewhere in step. */
class CarmenApp : Application() {

    override fun onCreate() {
        super.onCreate()
        AppColorMode.stored(this).apply()
        RingSyncReceiver.start(this)
    }
}
