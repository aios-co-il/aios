package co.il.aios.carmen

import android.app.NotificationManager
import android.content.Context
import android.util.Log
import androidx.core.content.edit
import java.util.UUID
import kotlin.concurrent.thread

/**
 * Keeps this phone's alarms in step with the rings its user asked for elsewhere, and with the
 * meetings in its calendar. [RingSyncReceiver] runs it every few minutes, also with the app closed.
 * Everything it sets is a [PhoneReminders] alarm, so it rings without a network.
 */
class RingSync(context: Context) {
    private val app = context.applicationContext
    private val prefs = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private val account = AiosAccount(app)
    private val reminders = PhoneReminders(app)

    /**
     * Blocking. Without a network only the calendar is followed, by the rules last read. Returns
     * whether the server answered.
     */
    fun run(): Boolean {
        synchronized(LOCK) {
            val owner = account.choiceOwner ?: return false
            val fetched = runCatching { fetch(owner) }
                .onSuccess { announceRequests(owner) }
                .onFailure { Log.w(TAG, "Reading the rings failed", it) }
            runCatching { followCalendar(storedRules(owner)) }.onFailure { Log.w(TAG, "Following the calendar failed", it) }
            prefs.edit { putLong(KEY_RAN_AT, System.currentTimeMillis()) }
            return fetched.isSuccess
        }
    }

    /**
     * Blocking, for [millis] at most. Run just before a ring of the server sounds: one cancelled or
     * moved there, or whose task was closed, is then off the list. Without an answer it rings.
     */
    fun runWithin(millis: Long) =
        thread(name = "ring-check") {
            runCatching { run() }.onFailure { Log.w(TAG, "Checking a ring failed", it) }
        }.join(millis)

    /** Whether the last run is recent enough to skip one when a screen opens. */
    fun isFresh(now: Long): Boolean = now - prefs.getLong(KEY_RAN_AT, 0) in 0 until FRESH_MS

    /** Whether a meeting this ring is for is still in the calendar; an unreadable calendar counts as yes. */
    fun stillWanted(reminder: PhoneReminder, now: Long): Boolean {
        if (!reminder.isFromCalendar) return true
        val owner = account.choiceOwner ?: return true
        if (!PhoneCalendar.isAllowed(app)) return true
        return runCatching {
            meetingRings(storedRules(owner), now).any { it.origin == reminder.origin }
        }.getOrDefault(true)
    }

    private fun fetch(owner: String) {
        val done = reminders.done()
        val answer = account.syncRings(
            RingSyncWire.Phone(
                deviceId = deviceId(app),
                calendarAllowed = PhoneCalendar.isAllowed(app),
                soundsAllowed = Notifications.remindersAllowed(app, ReminderSounds.of(app, ReminderKind.GENERAL)),
            ),
            done,
        )
        // Another user or organization signed in meanwhile: the next run reads theirs.
        if (account.choiceOwner != owner) return
        prefs.edit { putString(KEY_RULES, answer.rules).putString(KEY_OWNER, owner) }
        reminders.replace(WantedRing.SERVER, answer.rings)
        reminders.forgetDone(done.filter { it.origin.startsWith(WantedRing.SERVER) })
    }

    /** After [fetch], which is how the server knows this phone. A failure leaves the rings as they are. */
    private fun announceRequests(owner: String) {
        runCatching { PhoneRequests(app).announce(owner) }.onFailure { Log.w(TAG, "Reading the phone requests failed", it) }
    }

    private fun followCalendar(rules: List<MeetingRule>) {
        val now = System.currentTimeMillis()
        reminders.forgetDone(
            reminders.done().filter { it.origin.startsWith(WantedRing.MEETING) && it.atMillis < now - MeetingRings.AHEAD_MS },
        )
        if (rules.isNotEmpty() && !PhoneCalendar.isAllowed(app)) {
            askForCalendar(now)
            return
        }
        reminders.replace(WantedRing.MEETING, meetingRings(rules, now))
    }

    private fun meetingRings(rules: List<MeetingRule>, now: Long): List<WantedRing> {
        val longest = rules.maxOfOrNull { it.minutesBefore } ?: return emptyList()
        val to = now + MeetingRings.AHEAD_MS + longest * 60_000L
        return MeetingRings.of(rules, PhoneCalendar.meetings(app, now, to), now)
    }

    /** Once for each change of the rules, then once a day at most. */
    private fun askForCalendar(now: Long) {
        val rules = prefs.getString(KEY_RULES, null)
        if (prefs.getString(KEY_ASKED_FOR, null) == rules && now - prefs.getLong(KEY_ASKED_AT, 0) < ASK_AGAIN_MS) return
        Notifications.createChannels(app)
        app.getSystemService(NotificationManager::class.java)
            .notify(Notifications.CALENDAR_ID, Notifications.askForCalendar(app))
        prefs.edit { putString(KEY_ASKED_FOR, rules).putLong(KEY_ASKED_AT, now) }
    }

    private fun storedRules(owner: String): List<MeetingRule> =
        if (prefs.getString(KEY_OWNER, null) == owner) RingSyncWire.rules(prefs.getString(KEY_RULES, null)) else emptyList()

    companion object {
        /** This installation's own id, the same in every call about this phone. */
        fun deviceId(context: Context): String = synchronized(DEVICE_LOCK) {
            val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            prefs.getString(KEY_DEVICE, null)
                ?: UUID.randomUUID().toString().also { prefs.edit { putString(KEY_DEVICE, it) } }
        }

        private const val TAG = "RingSync"
        private const val PREFS = "carmen_ring_sync"
        private const val KEY_DEVICE = "device"
        private const val KEY_OWNER = "owner"
        private const val KEY_RULES = "rules"
        private const val KEY_RAN_AT = "ran_at"
        private const val KEY_ASKED_FOR = "asked_for"
        private const val KEY_ASKED_AT = "asked_at"
        private const val FRESH_MS = 30_000L
        private const val ASK_AGAIN_MS = 24 * 60 * 60_000L
        private val LOCK = Any()
        private val DEVICE_LOCK = Any()
    }
}
