package co.il.aios.carmen

import android.app.NotificationManager
import android.content.Context
import androidx.core.content.edit

/**
 * The user's [PhoneRequest]s on this phone: [RingSync] announces new ones, and [PhoneRequestActivity]
 * shows one and takes it. All calls are blocking and throw without a network.
 */
class PhoneRequests(context: Context) {
    private val app = context.applicationContext
    private val prefs = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private val account = AiosAccount(app)

    /** Tells the server what this phone can run, and returns what waits for it. */
    fun open(): List<PhoneRequest> = account.openPhoneRequests(RingSync.deviceId(app))

    /** Takes a request, once across all of the user's phones, after their tap. */
    fun take(id: String): TakenRequest = account.takePhoneRequest(id, RingSync.deviceId(app))

    /** One notification for each new ask, and none for what was used or ran out of time. */
    fun announce(owner: String) {
        val waiting = open()
        // Another user signed in meanwhile: the next run shows theirs.
        if (account.choiceOwner != owner) return
        val manager = app.getSystemService(NotificationManager::class.java)
        manager.activeNotifications
            .filter { shown -> shown.id == Notifications.REQUEST_ID && waiting.none { it.id == shown.tag } }
            .forEach { manager.cancel(it.tag, it.id) }

        val announced = prefs.getStringSet(KEY_ANNOUNCED, null).orEmpty()
        val now = System.currentTimeMillis()
        waiting.filter { it.ask !in announced && it.id != onScreen }.forEach {
            manager.notify(it.id, Notifications.REQUEST_ID, Notifications.phoneRequest(app, it, now))
        }
        prefs.edit { putStringSet(KEY_ANNOUNCED, waiting.map { it.ask }.toSet()) }
    }

    fun dismiss(id: String) = app.getSystemService(NotificationManager::class.java).cancel(id, Notifications.REQUEST_ID)

    companion object {
        /** The request the user is looking at, which needs no notification. */
        @Volatile var onScreen: String? = null

        private const val PREFS = "carmen_phone_requests"
        private const val KEY_ANNOUNCED = "announced"

        /** What will happen, for the user to approve. */
        fun describe(context: Context, request: PhoneRequest): String = when (request.tool) {
            OpenApp.TOOL -> context.getString(R.string.request_open_app, PhoneRequestWire.appName(request))
            Navigate.LOCATION_TOOL -> context.getString(R.string.request_gps)
            TidyPhone.TOOL -> context.getString(
                R.string.request_tidy, PhoneRequestWire.tidyKind(request)?.let { context.getString(it.title) }.orEmpty(),
            )
            else -> context.getString(
                when (PhoneRequestWire.media(request)) {
                    MediaAction.PLAY -> R.string.request_media_play
                    MediaAction.PAUSE -> R.string.request_media_pause
                    MediaAction.NEXT -> R.string.request_media_next
                    MediaAction.PREVIOUS -> R.string.request_media_previous
                    MediaAction.VOLUME_UP -> R.string.request_media_up
                    MediaAction.VOLUME_DOWN -> R.string.request_media_down
                    null -> R.string.request_gone
                },
            )
        }
    }
}
