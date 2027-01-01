package co.il.aios.carmen

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import androidx.core.app.NotificationCompat

/** Notification channels and builders for listening, activation, resume prompts and reminders. */
object Notifications {
    const val LISTENING_ID = 1
    const val WAKE_ID = 2
    const val RESUME_ID = 3
    const val CALENDAR_ID = 4

    /** Each request ([PhoneRequests]) has its own id as the tag. */
    const val REQUEST_ID = 5

    /** The row Android shows for several requests together. Cancelling it cancels them too. */
    const val REQUEST_SUMMARY_ID = 6

    /** Reminders count up from here ([PhoneReminders]), clear of the ids above. */
    const val FIRST_REMINDER_ID = 1_000

    private const val CHANNEL_LISTENING = "listening"
    private const val CHANNEL_WAKE = "wake"
    private const val CHANNEL_ACTIVE = "active"
    private const val CHANNEL_RESUME = "resume"
    private const val CHANNEL_SETUP = "setup"
    private const val CHANNEL_REQUESTS = "requests"
    private const val CHANNEL_REMINDERS = "reminders"

    /** Keeps Android from bundling the calendar request with the listening notification, whose tap opens the chat. */
    private const val GROUP_SETUP = "setup"

    /** Keeps the requests in a bundle of their own, whose tap opens them and not the chat. */
    private const val GROUP_REQUESTS = "requests"

    /** Keeps the silent resume prompt out of the group Android gives every silent notification, reminders included. */
    private const val GROUP_RESUME = "resume"

    fun createChannels(context: Context) {
        val manager = context.getSystemService(NotificationManager::class.java)
        manager.createNotificationChannels(
            listOf(
                NotificationChannel(CHANNEL_LISTENING, "Carmen listening", NotificationManager.IMPORTANCE_LOW),
                NotificationChannel(CHANNEL_WAKE, "Carmen activation", NotificationManager.IMPORTANCE_HIGH),
                NotificationChannel(CHANNEL_ACTIVE, "Carmen conversation", NotificationManager.IMPORTANCE_LOW),
                NotificationChannel(CHANNEL_RESUME, "Resume listening", NotificationManager.IMPORTANCE_DEFAULT),
                NotificationChannel(
                    CHANNEL_SETUP, context.getString(R.string.setup_channel), NotificationManager.IMPORTANCE_DEFAULT,
                ),
                NotificationChannel(
                    CHANNEL_REQUESTS, context.getString(R.string.request_channel), NotificationManager.IMPORTANCE_HIGH,
                ),
            ),
        )
        // The single reminders channel of version 0.9.52 to 0.9.55; now each sound has its own.
        manager.deleteNotificationChannel(CHANNEL_REMINDERS)
    }

    /**
     * The channel reminders with [sound] ring on, made when first needed. Android fixes a channel's
     * sound once it is made, so each sound has a channel of its own. They ring as alarms, which
     * also play while the phone is on silent.
     */
    private fun reminderChannel(context: Context, sound: ReminderSound): String {
        val id = "$CHANNEL_REMINDERS-${sound.key}"
        val channel = NotificationChannel(
            id, context.getString(R.string.reminders_channel, sound.label), NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            enableVibration(true)
            lockscreenVisibility = Notification.VISIBILITY_PRIVATE
            setSound(sound.uri(context), REMINDER_AUDIO)
        }
        context.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        return id
    }

    /** Whether a reminder with [sound] would be shown: the app's notifications and the sound's channel are on. */
    fun remindersAllowed(context: Context, sound: ReminderSound): Boolean {
        val manager = context.getSystemService(NotificationManager::class.java)
        return manager.areNotificationsEnabled() &&
            manager.getNotificationChannel(reminderChannel(context, sound))?.importance != NotificationManager.IMPORTANCE_NONE
    }

    /** A reminder at its time: it stays until the user closes it or asks for ten more minutes. */
    fun reminder(context: Context, reminder: PhoneReminder, silent: Boolean = false): Notification {
        val snooze = PendingIntent.getBroadcast(context, reminder.id, ReminderReceiver.snooze(context, reminder), IMMUTABLE)
        return NotificationCompat.Builder(context, reminderChannel(context, ReminderSounds.of(context, reminder)))
            .setSmallIcon(R.drawable.ic_carmen)
            .setContentTitle(context.getString(R.string.reminder_title))
            .setContentText(reminder.text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(reminder.text))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setContentIntent(openApp(context))
            .setAutoCancel(true)
            .addAction(0, context.getString(R.string.reminder_snooze), snooze)
            .setSilent(silent)
            .build()
    }

    /** A reminder on a phone not unlocked since it restarted: it rings, and its text waits for the unlock. */
    fun lockedReminder(context: Context, ring: LockedRing): Notification =
        NotificationCompat.Builder(context, reminderChannel(context, ring.sound))
            .setSmallIcon(R.drawable.ic_carmen)
            .setContentTitle(context.getString(R.string.reminder_locked_title))
            .setContentText(context.getString(R.string.reminder_locked_text))
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setContentIntent(openApp(context))
            .setAutoCancel(true)
            .build()

    fun openApp(context: Context): PendingIntent = activity(context, MainActivity::class.java, 7)

    /** Ongoing notification required for the microphone foreground service, with a stop action. */
    fun listening(context: Context): Notification {
        val stop = PendingIntent.getService(
            context, 0, WakeWordService.intent(context, WakeWordService.ACTION_STOP), IMMUTABLE,
        )
        return NotificationCompat.Builder(context, CHANNEL_LISTENING)
            .setSmallIcon(R.drawable.ic_carmen)
            .setContentTitle(CarmenLook.voice(context).line(context.getString(R.string.listening_title)))
            .setContentText(context.getString(R.string.listening_text))
            .setOngoing(true)
            .setContentIntent(activity(context, MainActivity::class.java, 1))
            .addAction(0, context.getString(R.string.stop_listening), stop)
            .build()
    }

    /** Full-screen intent: opens the Carmen screen over the lock screen or as a heads-up. */
    fun wake(context: Context): Notification {
        val open = activity(context, CarmenActivity::class.java, 2)
        return NotificationCompat.Builder(context, CHANNEL_WAKE)
            .setSmallIcon(R.drawable.ic_carmen)
            .setContentTitle(context.getString(R.string.carmen_listening))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setFullScreenIntent(open, true)
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
    }

    /**
     * The activation notification for this moment: full-screen when the screen is off or locked,
     * so Carmen's screen opens over the lock screen; otherwise a quiet one (AIO-508), because on an
     * unlocked phone in use Android shows a full-screen notification as a heads-up popup.
     */
    fun activation(context: Context, screenOffOrLocked: Boolean): Notification =
        if (screenOffOrLocked) wake(context) else active(context)

    /** Quiet notification while Carmen talks on a phone in use: no popup or sound; a tap opens her screen. */
    fun active(context: Context): Notification =
        NotificationCompat.Builder(context, CHANNEL_ACTIVE)
            .setSmallIcon(R.drawable.ic_carmen)
            .setContentTitle(context.getString(R.string.carmen_listening))
            .setContentIntent(chat(context, 2))
            .setAutoCancel(true)
            .build()

    /**
     * The call while it runs, like a phone call: it stays in the shade when the screen is left,
     * a tap returns to it, and it mutes, unmutes or hangs up from there.
     */
    fun call(context: Context, muted: Boolean): Notification {
        val voice = CarmenLook.voice(context)
        val muteText = if (muted) R.string.call_unmute else R.string.call_mute
        return NotificationCompat.Builder(context, CHANNEL_ACTIVE)
            .setSmallIcon(R.drawable.ic_carmen)
            .setContentTitle(voice.line(context.getString(R.string.call_title)))
            .setContentText(context.getString(if (muted) R.string.call_muted else R.string.call_running))
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setUsesChronometer(true)
            .setContentIntent(chat(context, 4))
            .addAction(0, context.getString(muteText), service(context, WakeWordService.ACTION_TOGGLE_MUTE, 5))
            .addAction(0, context.getString(R.string.call_hang_up), service(context, WakeWordService.ACTION_SESSION_ENDED, 6))
            .build()
    }

    /** The chat, where a call runs on an unlocked phone (ChatCallMode). */
    private fun chat(context: Context, requestCode: Int): PendingIntent =
        PendingIntent.getActivity(context, requestCode, ChatCallMode.chatIntent(context), IMMUTABLE)

    private fun service(context: Context, action: String, requestCode: Int): PendingIntent =
        PendingIntent.getService(context, requestCode, WakeWordService.intent(context, action), IMMUTABLE)

    /** After reboot Android does not let an app start the microphone by itself; ask for one tap. */
    fun resume(context: Context, silent: Boolean = false): Notification =
        NotificationCompat.Builder(context, CHANNEL_RESUME)
            .setSmallIcon(R.drawable.ic_carmen)
            .setContentTitle(CarmenLook.voice(context).line(context.getString(R.string.resume_title)))
            .setContentText(context.getString(R.string.resume_text))
            .setContentIntent(activity(context, MainActivity::class.java, 3))
            .setGroup(GROUP_RESUME)
            .setSilent(silent)
            .setAutoCancel(true)
            .build()

    /** A meeting rule needs the phone's calendar: one tap shows Android's request ([RingSync]). */
    fun askForCalendar(context: Context): Notification =
        NotificationCompat.Builder(context, CHANNEL_SETUP)
            .setSmallIcon(R.drawable.ic_carmen)
            .setContentTitle(context.getString(R.string.calendar_ask_title))
            .setContentText(context.getString(R.string.calendar_ask_text))
            .setStyle(NotificationCompat.BigTextStyle().bigText(context.getString(R.string.calendar_ask_text)))
            .setContentIntent(activity(context, CalendarPermissionActivity::class.java, 8))
            .setGroup(GROUP_SETUP)
            .setAutoCancel(true)
            .build()

    /** An action asked for outside the app: a tap opens the screen that runs it, until it runs out of time. */
    fun phoneRequest(context: Context, request: PhoneRequest, now: Long): Notification {
        createChannels(context)
        val open = PhoneRequestActivity.intent(context, request.id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return NotificationCompat.Builder(context, CHANNEL_REQUESTS)
            .setSmallIcon(R.drawable.ic_carmen)
            .setContentTitle(context.getString(R.string.request_title))
            .setContentText(PhoneRequests.describe(context, request))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setTimeoutAfter((request.expiresAt - now).coerceAtLeast(MIN_SHOWN_MS))
            .setContentIntent(PendingIntent.getActivity(context, 9, open, IMMUTABLE))
            .setGroup(GROUP_REQUESTS)
            .setGroupAlertBehavior(NotificationCompat.GROUP_ALERT_CHILDREN)
            .setAutoCancel(true)
            .build()
    }

    /**
     * The requests' bundle, until the last of them runs out of time at [lastExpiry]. A tap shows them
     * all. It doesn't cancel itself on a tap, which would take the requests it holds with it.
     */
    fun phoneRequests(context: Context, lastExpiry: Long, now: Long): Notification {
        createChannels(context)
        val open = PhoneRequestActivity.listIntent(context).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return NotificationCompat.Builder(context, CHANNEL_REQUESTS)
            .setSmallIcon(R.drawable.ic_carmen)
            .setContentTitle(context.getString(R.string.request_list_title))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setTimeoutAfter((lastExpiry - now).coerceAtLeast(MIN_SHOWN_MS))
            .setContentIntent(PendingIntent.getActivity(context, 10, open, IMMUTABLE))
            .setGroup(GROUP_REQUESTS)
            .setGroupSummary(true)
            .setGroupAlertBehavior(NotificationCompat.GROUP_ALERT_CHILDREN)
            .build()
    }

    private fun activity(context: Context, target: Class<*>, requestCode: Int): PendingIntent {
        val intent = Intent(context, target).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return PendingIntent.getActivity(context, requestCode, intent, IMMUTABLE)
    }

    val REMINDER_AUDIO: AudioAttributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()

    /** A phone whose clock runs ahead still shows the request for a while. */
    private const val MIN_SHOWN_MS = 60_000L

    const val IMMUTABLE = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
}
