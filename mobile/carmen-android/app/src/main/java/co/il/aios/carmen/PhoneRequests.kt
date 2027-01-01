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
        val manager = app.getSystemService(NotificationManager::class.java)
        val now = System.currentTimeMillis()
        synchronized(LOCK) {
            // Signed out or another user signed in meanwhile: the next run shows theirs.
            if (account.choiceOwner != owner) return
            val (kept, over) = shownIds(manager).partition { id -> waiting.any { it.id == id } }
            over.forEach { manager.cancel(it, Notifications.REQUEST_ID) }
            val news = RequestNews.of(waiting, announced(), onScreen)
            val shown = waiting.filter { it.id in kept || it in news.fresh }
            if (shown.isEmpty()) {
                manager.cancel(Notifications.REQUEST_SUMMARY_ID)
            } else if (news.fresh.isNotEmpty()) {
                manager.notify(Notifications.REQUEST_SUMMARY_ID, Notifications.phoneRequests(app, shown.maxOf { it.expiresAt }, now))
            }
            news.fresh.forEach {
                manager.notify(it.id, Notifications.REQUEST_ID, Notifications.phoneRequest(app, it, now))
            }
            prefs.edit { putStringSet(KEY_ANNOUNCED, news.announced) }
        }
    }

    /** The user saw [request] on its screen, so it needs no notification unless it is asked for again. */
    fun seen(request: PhoneRequest) {
        dismiss(request.id)
        synchronized(LOCK) { prefs.edit { putStringSet(KEY_ANNOUNCED, announced() + request.ask) } }
    }

    private fun announced(): Set<String> = prefs.getStringSet(KEY_ANNOUNCED, null).orEmpty()

    fun dismiss(id: String) {
        val manager = app.getSystemService(NotificationManager::class.java)
        synchronized(LOCK) {
            manager.cancel(id, Notifications.REQUEST_ID)
            if ((shownIds(manager) - id).isEmpty()) manager.cancel(Notifications.REQUEST_SUMMARY_ID)
        }
    }

    companion object {
        /** The request the user is looking at, which needs no notification. */
        @Volatile var onScreen: String? = null

        private const val PREFS = "carmen_phone_requests"
        private const val KEY_ANNOUNCED = "announced"
        private val LOCK = Any()

        /** Called once the account is cleared: the notifications tell what the user who left asked for. */
        fun forget(context: Context) {
            val manager = context.getSystemService(NotificationManager::class.java)
            synchronized(LOCK) {
                shownIds(manager).forEach { manager.cancel(it, Notifications.REQUEST_ID) }
                manager.cancel(Notifications.REQUEST_SUMMARY_ID)
                context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit { clear() }
            }
        }

        /** The requests whose notifications are showing. */
        private fun shownIds(manager: NotificationManager): List<String> =
            manager.activeNotifications.filter { it.id == Notifications.REQUEST_ID }.mapNotNull { it.tag }

        /** What the user reads after it ran. The tools' own answers are worded for the model and can't tell whether a screen opened. */
        fun outcome(context: Context, request: PhoneRequest): String = when (request.tool) {
            PhoneTools.MEDIA_CONTROL -> PhoneRequestWire.media(request)?.done.orEmpty()
            Navigate.LOCATION_TOOL -> context.getString(R.string.request_ran_gps)
            else -> context.getString(R.string.request_ran)
        }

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
