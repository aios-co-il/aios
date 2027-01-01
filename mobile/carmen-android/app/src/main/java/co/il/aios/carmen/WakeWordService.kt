package co.il.aios.carmen

import android.Manifest
import android.app.KeyguardManager
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.widget.Toast
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

/**
 * Microphone foreground service: keeps the wake word engine running with the app in the
 * background or the screen locked, and activates Carmen when the phrase is heard. With the wake
 * word off ([ListeningPrefs]) it runs only for the length of a call opened by a tap.
 */
class WakeWordService : Service(), WakeWordEngine.Listener {

    private val handler = Handler(Looper.getMainLooper())
    private val gate = ActivationGate()
    private lateinit var log: EventLog
    private lateinit var voice: CarmenVoice
    private lateinit var account: AiosAccount
    private var engine: WakeWordEngine? = null
    private var conversation: LiveConversation? = null
    private var cue: ActivationCue? = null

    /** Pauses music from the wake itself to the session's end, so the cue is heard before the call connects. */
    private lateinit var focus: HeldAudioFocus

    /** The stored voice this activation speaks in, read once so the cue and the call agree. */
    private var callVoice: VoicePreference.Choice? = null

    /** The project this activation's questions go to ("היי לילו"), null for Carmen herself. */
    private var callProject: String? = null
    private var talkWhenReady = false

    /** The project a tap asked for while the engine was still starting. */
    private var talkProject: String? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private lateinit var bubble: CallBubble

    /** Whether the call screen is in front; the floating button shows only while it is not. */
    private var callScreenShown = false

    private val endSessionOnTimeout = Runnable { endSession("timeout") }
    private val sampleBattery = object : Runnable {
        override fun run() {
            log.record(EventLog.Event.BATTERY_SAMPLE)
            renewWakeLock()
            handler.postDelayed(this, BATTERY_SAMPLE_MS)
        }
    }

    override fun onCreate() {
        super.onCreate()
        log = EventLog(this)
        voice = CarmenVoice(this, log)
        account = AiosAccount(this)
        bubble = CallBubble(this)
        focus = HeldAudioFocus(getSystemService(AudioManager::class.java), AudioAttributes.USAGE_ASSISTANT)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> stopListening()
            ACTION_TALK -> talk(intent?.getStringExtra(EXTRA_PROJECT))
            ACTION_SESSION_ENDED -> endSession("closed")
            ACTION_APP_MIC -> lendMicrophoneToApp(true)
            ACTION_APP_MIC_DONE -> lendMicrophoneToApp(false)
            ACTION_TOGGLE_MUTE -> setMuted(!CarmenSession.micMuted)
            ACTION_CALL_SCREEN_SHOWN -> showCallScreen(true)
            ACTION_CALL_SCREEN_HIDDEN -> showCallScreen(false)
            else -> {
                ListeningPrefs.setEnabled(this, true)
                startListening()
            }
        }
        return START_NOT_STICKY
    }

    private fun startListening() {
        if (engine != null) return
        try {
            ServiceCompat.startForeground(
                this, Notifications.LISTENING_ID, Notifications.listening(this),
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE,
            )
        } catch (e: RuntimeException) {
            // Android refuses a microphone service started from the background; ask for a tap.
            log.record(EventLog.Event.ERROR, "Foreground start refused: ${e.message}")
            getSystemService(NotificationManager::class.java)
                .notify(Notifications.RESUME_ID, Notifications.resume(this))
            stopSelf()
            return
        }
        // Opening the app also resumes listening, and then the prompt to tap is no longer true.
        getSystemService(NotificationManager::class.java).cancel(Notifications.RESUME_ID)
        acquireWakeLock()
        status = Status.STARTING
        engine = VoskWakeWordEngine(this).also { it.start(this) }
    }

    override fun onReady() {
        gate.arm()
        status = Status.ARMED
        log.record(EventLog.Event.LISTENING_STARTED)
        handler.post(sampleBattery)
        if (talkWhenReady) {
            talkWhenReady = false
            activate("manual", talkProject, tapped = true)
        }
    }

    /** The chat's live button: the same activation as the wake word, by tap, with [projectWord]'s project if any. */
    private fun talk(projectWord: String?) {
        if (engine == null || status == Status.STARTING) {
            talkWhenReady = true
            talkProject = projectWord
            startListening()
        } else {
            // IDLE only while the Command Center holds the microphone; a running session stays as is.
            if (gate.state == ActivationGate.State.IDLE) gate.arm()
            activate("manual", projectWord, tapped = true)
        }
    }

    override fun onWakeWord(words: List<RecognizedWord>, wake: WakeName) {
        activate(words.joinToString(" ") { "${it.word}:${"%.2f".format(it.confidence)}" }, wake.projectWord)
    }

    private fun activate(detail: String, projectWord: String? = null, tapped: Boolean = false) {
        if (!gate.tryActivate(System.currentTimeMillis(), tapped)) {
            log.record(EventLog.Event.WAKE_IGNORED, detail)
            return
        }
        callProject = projectWord
        engine?.setPaused(true)
        focus.take()
        status = Status.ACTIVE
        log.record(EventLog.Event.WAKE_DETECTED, detail)
        CarmenSession.begin()
        // The call screen opens now, so the floating button waits until the user leaves it.
        callScreenShown = true
        showCarmen()
        val activatedAt = System.currentTimeMillis()
        // Typing and "אני כבר איתך" at once; once connected Carmen greets herself (AIO-543).
        cue?.release()
        val voices = VoicePreference(this, account)
        callVoice = voices.selected
        // A pick made elsewhere meanwhile reaches the phone here and applies from the next call.
        voices.refresh()
        cue = ActivationCue(this, callVoice?.id).also { activationCue ->
            activationCue.play { if (!account.isSignedIn) startConversation(activatedAt) }
        }
        if (account.isSignedIn) startConversation(activatedAt)
        handler.postDelayed(endSessionOnTimeout, ActivationGate.DEFAULT_MAX_SESSION_MS)
    }

    /** Opens the live conversation with Carmen's brain while the activation cue plays. */
    private fun startConversation(activatedAt: Long) {
        if (gate.state != ActivationGate.State.ACTIVE || conversation != null) return
        if (!account.isSignedIn) {
            CarmenSession.notice(CarmenLook.voice(this).line(getString(R.string.sign_in_to_talk)))
            handler.removeCallbacks(endSessionOnTimeout)
            handler.postDelayed(endSessionOnTimeout, SIGNED_OUT_SESSION_MS)
            return
        }
        conversation = newConversation(activatedAt).also { it.start() }
        // After the activation notification has opened the call screen (also over the lock screen).
        handler.postDelayed(showCallNotification, CALL_NOTIFICATION_DELAY_MS)
        watchPhoneCalls(true)
        updateBubble()
    }

    private val showCallNotification = Runnable { postCallNotification() }

    private fun postCallNotification() {
        if (gate.state != ActivationGate.State.ACTIVE) return
        getSystemService(NotificationManager::class.java)
            .notify(Notifications.WAKE_ID, Notifications.call(this, CarmenSession.micMuted))
    }

    private fun showCallScreen(shown: Boolean) {
        callScreenShown = shown
        updateBubble()
    }

    /** The floating button follows the call: on while it runs with its screen away, off otherwise. */
    private fun updateBubble() {
        val callActive = gate.state == ActivationGate.State.ACTIVE && conversation != null
        if (CallBubble.wanted(callActive, callScreenShown)) {
            bubble.show()
        } else {
            bubble.hide()
        }
    }

    /** Mutes or unmutes the call's microphone, from the call screen or its notification. */
    private fun setMuted(muted: Boolean) {
        if (gate.state != ActivationGate.State.ACTIVE) return
        CarmenSession.micMuted = muted
        if (!muted) phoneHold = false
        CarmenSession.refresh()
        if (!handler.hasCallbacks(showCallNotification)) postCallNotification()
    }

    /** Whether the microphone was muted for a phone call, so it comes back when the phone call ends. */
    private var phoneHold = false

    private var phoneWatch: AutoCloseable? = null

    private fun onPhoneMode(mode: Int) {
        when (PhoneCallHold.next(mode, phoneHold, CarmenSession.micMuted)) {
            PhoneCallHold.Step.HOLD -> {
                setMuted(true)
                phoneHold = true
            }
            PhoneCallHold.Step.RESUME -> {
                setMuted(false)
                // The phone app left the audio in its own mode; the conversation needs its own back.
                getSystemService(AudioManager::class.java).mode = AudioManager.MODE_IN_COMMUNICATION
            }
            PhoneCallHold.Step.NONE -> Unit
        }
    }

    /** A phone call that rings or starts during the conversation mutes it, and its end unmutes it. */
    private fun watchPhoneCalls(on: Boolean) {
        phoneWatch?.close()
        phoneWatch = null
        if (on && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            phoneWatch = PhoneCallWatch(this, ::onPhoneMode).also { it.start() }
        }
    }

    /**
     * The provider of the stored voice, OpenAI when nothing is picked; ElevenLabs hands over to
     * OpenAI in Carmen's configured voice when unavailable.
     */
    private fun newConversation(activatedAt: Long): LiveConversation {
        val pick = callVoice
        if (pick == null || !pick.usesElevenLabs) return openAiConversation(activatedAt, pick?.id)
        lateinit var elevenLabs: ElevenLabsConversation
        elevenLabs = ElevenLabsConversation(
            this, account, log, callListener(), activatedAt, pick.id, callProject,
            onUnavailable = {
                handler.post {
                    // Only if this activation is still waiting on that conversation.
                    if (gate.state == ActivationGate.State.ACTIVE && conversation === elevenLabs) {
                        conversation = openAiConversation(activatedAt, voice = null).also { it.start() }
                    }
                }
            },
        )
        return elevenLabs
    }

    private fun openAiConversation(activatedAt: Long, voice: String?) =
        RealtimeConversation(this, account, log, callListener(), activatedAt, voice, callProject)

    /** Typing is heard while the call checks something. */
    private fun callListener(): LiveConversation.Listener = WaitingSound(this, conversationListener)

    private val conversationListener = object : LiveConversation.Listener {
        override fun onState(state: CarmenSession.State) {
            // Her live voice takes over from the activation cue.
            if (state == CarmenSession.State.SPEAKING) handler.post { cue?.silence() }
            CarmenSession.setState(state)
        }
        override fun onTranscript(line: String) = CarmenSession.addLine(line)
        override fun onEnded(reason: String) {
            if (reason.startsWith("error")) {
                // The name goes in before the reason, so nothing in the reason reads as a slot.
                val failed = CarmenLook.voice(this@WakeWordService).line(getString(R.string.conversation_failed))
                CarmenSession.notice(failed.format(reason))
                voice.say(getString(R.string.conversation_failed_spoken))
            }
            handler.post {
                conversation = null
                if (reason == SpokenEnd.LISTENING_OFF) turnWakeWordOffByVoice()
                endSession(reason)
            }
        }
    }

    /** "סיים האזנה": the wake word goes off with the call, and the screen says how to bring it back. */
    private fun turnWakeWordOffByVoice() {
        ListeningPrefs.setEnabled(this, false)
        Toast.makeText(applicationContext, R.string.listening_off_by_voice, Toast.LENGTH_LONG).show()
    }

    private fun showCarmen() {
        val screenOffOrLocked = !getSystemService(PowerManager::class.java).isInteractive ||
            getSystemService(KeyguardManager::class.java).isKeyguardLocked
        getSystemService(NotificationManager::class.java)
            .notify(Notifications.WAKE_ID, Notifications.activation(this, screenOffOrLocked))
        // Over the lock screen the call has its own screen; otherwise it runs inside the chat
        // (ChatCallMode), which opens directly when the app is visible.
        startActivity(if (screenOffOrLocked) Intent(this, CarmenActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) else ChatCallMode.chatIntent(this))
    }

    private fun endSession(reason: String) {
        // A running conversation always stops, even if the session state already moved on.
        conversation?.also { conversation = null }?.stop(reason)
        cue?.release()
        cue = null
        focus.release()
        handler.removeCallbacks(showCallNotification)
        watchPhoneCalls(false)
        bubble.hide()
        phoneHold = false
        if (gate.state != ActivationGate.State.ACTIVE) return
        handler.removeCallbacks(endSessionOnTimeout)
        CarmenSession.setState(CarmenSession.State.ENDED)
        getSystemService(NotificationManager::class.java).cancel(Notifications.WAKE_ID)
        gate.endSession(System.currentTimeMillis())
        log.record(EventLog.Event.SESSION_ENDED, reason)
        if (!ListeningPrefs.isEnabled(this)) {
            // A call opened by a tap while the wake word is off: the microphone closes with it.
            status = Status.STOPPED
            stopSelf()
            return
        }
        engine?.setPaused(false)
        status = Status.ARMED
    }

    /**
     * The in-app Command Center's live voice needs the microphone: the wake word steps aside
     * while the app screen holds it and listens again when the user leaves that screen.
     */
    private fun lendMicrophoneToApp(lend: Boolean) {
        if (gate.state == ActivationGate.State.ACTIVE) return
        if (lend && gate.state == ActivationGate.State.ARMED) {
            gate.disarm()
            engine?.setPaused(true)
            log.record(EventLog.Event.MIC_LENT_TO_APP)
        } else if (!lend && gate.state == ActivationGate.State.IDLE && engine != null) {
            engine?.setPaused(false)
            gate.arm()
        }
    }

    override fun onError(message: String, error: Throwable?) {
        log.record(EventLog.Event.ERROR, "$message: ${error?.message.orEmpty()}")
        stopListening()
    }

    private fun stopListening() {
        ListeningPrefs.setEnabled(this, false)
        stopSelf()
    }

    private fun acquireWakeLock() {
        // Keeps the CPU processing microphone audio while the screen is off.
        wakeLock = getSystemService(PowerManager::class.java)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "carmen:wakeword")
            .apply { setReferenceCounted(false) }
        renewWakeLock()
    }

    /** Re-acquired on each battery sample, so a lost service cannot hold the CPU for long. */
    private fun renewWakeLock() {
        wakeLock?.acquire(WAKE_LOCK_TIMEOUT_MS)
    }

    override fun onDestroy() {
        endSession("listening stopped")
        handler.removeCallbacksAndMessages(null)
        engine?.stop()
        if (engine != null) log.record(EventLog.Event.LISTENING_STOPPED)
        engine = null
        gate.disarm()
        voice.shutdown()
        wakeLock?.takeIf { it.isHeld }?.release()
        status = Status.STOPPED
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    enum class Status { STOPPED, STARTING, ARMED, ACTIVE }

    companion object {
        const val ACTION_START = "co.il.aios.carmen.START"
        const val ACTION_STOP = "co.il.aios.carmen.STOP"
        const val ACTION_TALK = "co.il.aios.carmen.TALK"
        const val ACTION_SESSION_ENDED = "co.il.aios.carmen.SESSION_ENDED"
        const val ACTION_APP_MIC = "co.il.aios.carmen.APP_MIC"
        const val ACTION_APP_MIC_DONE = "co.il.aios.carmen.APP_MIC_DONE"
        const val ACTION_TOGGLE_MUTE = "co.il.aios.carmen.TOGGLE_MUTE"
        const val ACTION_CALL_SCREEN_SHOWN = "co.il.aios.carmen.CALL_SCREEN_SHOWN"
        const val ACTION_CALL_SCREEN_HIDDEN = "co.il.aios.carmen.CALL_SCREEN_HIDDEN"
        private const val CALL_NOTIFICATION_DELAY_MS = 1_500L
        private const val EXTRA_PROJECT = "project"
        private const val BATTERY_SAMPLE_MS = 15 * 60 * 1000L
        private const val SIGNED_OUT_SESSION_MS = 8_000L
        private const val WAKE_LOCK_TIMEOUT_MS = BATTERY_SAMPLE_MS + 5 * 60 * 1000L

        @Volatile
        var status: Status = Status.STOPPED
            private set

        fun intent(context: Context, action: String): Intent =
            Intent(context, WakeWordService::class.java).setAction(action)

        /** Turns wake word listening on. */
        fun start(context: Context) {
            ContextCompat.startForegroundService(context, intent(context, ACTION_START))
        }

        /** Turns wake word listening off, also when the service is not running. */
        fun turnOff(context: Context) {
            ListeningPrefs.setEnabled(context, false)
            send(context, ACTION_STOP)
        }

        /** Resumes listening after a reboot or a refused background start, once the app is visible. */
        fun resumeIfEnabled(context: Context) {
            val micGranted = context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) ==
                PackageManager.PERMISSION_GRANTED
            if (ListeningPrefs.isEnabled(context) && status == Status.STOPPED && micGranted) start(context)
        }

        /**
         * Opens a conversation now, with [projectWord]'s project or with Carmen herself, starting
         * the microphone service first if it is off. The wake word stays on or off as it was.
         */
        fun talk(context: Context, projectWord: String?) {
            val intent = intent(context, ACTION_TALK).putExtra(EXTRA_PROJECT, projectWord)
            if (status == Status.STOPPED) {
                ContextCompat.startForegroundService(context, intent)
            } else {
                context.startService(intent)
            }
        }

        fun send(context: Context, action: String) {
            if (status != Status.STOPPED) context.startService(intent(context, action))
        }
    }
}
