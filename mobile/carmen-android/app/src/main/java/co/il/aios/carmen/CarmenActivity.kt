package co.il.aios.carmen

import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.view.WindowManager
import android.widget.Chronometer
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity

/**
 * The call screen shown on activation, over the lock screen when needed: Carmen's video tile in
 * her office, as on a video call, moving with her state (CarmenClips, MiniMeMotion or
 * OrbBuddyView), with a call timer, her latest words as captions, mute and end.
 */
class CarmenActivity : AppCompatActivity() {

    private var face: CarmenPortrait? = null
    private var clips: CarmenClips? = null
    private var orb: OrbBuddyView? = null
    private var miniMe: MiniMeMotion? = null
    private var pictureMotion: AvatarMotion? = null
    private lateinit var stateText: TextView
    private lateinit var voice: AssistantVoice
    private val closeAfterEnd = Runnable { if (!isFinishing) finish() }

    private val render: (CarmenSession.Snapshot) -> Unit = { snapshot ->
        face?.state = snapshot.state
        clips?.setState(snapshot.state)
        orb?.state = snapshot.state
        miniMe?.state = snapshot.state
        stateText.text = voice.line(getString(stateLabel(snapshot.state)))
        showMuted()
        // The session is over: leave the lock screen so the display can turn off again.
        stateText.removeCallbacks(closeAfterEnd)
        if (snapshot.state == CarmenSession.State.ENDED) stateText.postDelayed(closeAfterEnd, CLOSE_AFTER_END_MS)
        findViewById<TextView>(R.id.notice_text).apply {
            text = snapshot.notice
            visibility = if (snapshot.notice == null) View.GONE else View.VISIBLE
        }
        findViewById<TextView>(R.id.caption_text).text = snapshot.lines.lastOrNull().orEmpty()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        showOverLockScreen()
        setContentView(R.layout.activity_carmen)
        keepClearOfSystemBars()
        stateText = findViewById(R.id.state_text)
        // Rounded tile corners (the XML attribute needs API 31; minSdk is 30).
        findViewById<View>(R.id.call_tile).clipToOutline = true
        voice = CarmenLook.voice(this)
        findViewById<TextView>(R.id.call_name).text = voice.line(getString(R.string.call_name))
        findViewById<TextView>(R.id.call_tile_name).text = voice.line(getString(R.string.call_tile_name))
        val portrait = findViewById<ImageView>(R.id.carmen_portrait)
        CarmenLook.showPortrait(portrait)
        face = CarmenPortrait(portrait, findViewById(R.id.portrait_glow), fixedFrame = true)
        findViewById<Chronometer>(R.id.call_timer).apply {
            base = SystemClock.elapsedRealtime()
            start()
        }
        // The look moves with her state: the character's clips, the Mini Me's picture, or the
        // live orb; לילו's and זומי's own pictures breathe and move with her voice (AvatarMotion).
        val miniMeFigure = portrait.drawable as? MiniMeDrawable
        when {
            CarmenLook.isCharacter(this) -> clips = CarmenClips(findViewById(R.id.carmen_clips))
            CarmenLook.isPicture(this) -> {
                findViewById<TextView>(R.id.call_tile_name).text = voice.name
                // Her lips move with her voice over the picture's own smile (TalkingMouth).
                val mouth = CarmenLook.portraitPicture(this)?.let { TalkingMouth.attach(portrait, it) }
                pictureMotion = AvatarMotion(portrait, followVoice = true, mouth = mouth)
            }
            miniMeFigure != null -> {
                miniMe = MiniMeMotion(miniMeFigure)
                // The tile names whoever is on it; Carmen's title is hers alone.
                findViewById<TextView>(R.id.call_tile_name).text = voice.name
            }
            else -> orb = findViewById<OrbBuddyView>(R.id.carmen_orb).apply { visibility = View.VISIBLE }
        }
        CarmenSession.observe(render)
        findViewById<ImageButton>(R.id.close_button).setOnClickListener { endCall() }
        findViewById<ImageButton>(R.id.mute_button).setOnClickListener { toggleMute() }
        // Back leaves the call running, like a phone call; the red button hangs up.
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (CarmenSession.snapshot.state == CarmenSession.State.ENDED) finish() else moveTaskToBack(true)
            }
        })
        findViewById<TextView>(R.id.false_activation_button).setOnClickListener {
            EventLog(this).record(EventLog.Event.FALSE_ACTIVATION)
            Toast.makeText(this, R.string.false_activation_recorded, Toast.LENGTH_SHORT).show()
            endCall()
        }
    }

    /**
     * Ends the conversation now, then closes the screen. Waiting for onDestroy is not enough:
     * Android can run it seconds after finish() (while the home screen animates), and the
     * call went on talking until then.
     */
    private fun endCall() {
        WakeWordService.send(this, WakeWordService.ACTION_SESSION_ENDED)
        finish()
    }

    /** The service mutes, so the call's notification shows the same; [showMuted] follows. */
    private fun toggleMute() = WakeWordService.send(this, WakeWordService.ACTION_TOGGLE_MUTE)

    private fun showMuted() {
        val button = findViewById<ImageButton>(R.id.mute_button)
        button.isSelected = CarmenSession.micMuted
        button.setImageResource(if (CarmenSession.micMuted) R.drawable.ic_mic_off else R.drawable.ic_mic)
    }

    private fun showOverLockScreen() {
        setShowWhenLocked(true)
        setTurnScreenOn(true)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    private fun stateLabel(state: CarmenSession.State) = when (state) {
        CarmenSession.State.ACKNOWLEDGING -> R.string.state_acknowledging
        CarmenSession.State.CONNECTING -> R.string.state_connecting
        CarmenSession.State.LISTENING -> R.string.state_listening
        CarmenSession.State.THINKING -> R.string.state_thinking
        CarmenSession.State.SPEAKING -> R.string.state_speaking
        CarmenSession.State.ENDED -> R.string.state_ended
    }

    override fun onResume() {
        super.onResume()
        WakeWordService.send(this, WakeWordService.ACTION_CALL_SCREEN_SHOWN)
        face?.start()
        clips?.resume()
        orb?.start()
        miniMe?.start()
        pictureMotion?.start()
    }

    override fun onPause() {
        // Leaving the call screen while the call runs brings up the floating button.
        if (!isFinishing) WakeWordService.send(this, WakeWordService.ACTION_CALL_SCREEN_HIDDEN)
        face?.stop()
        clips?.pause()
        orb?.stop()
        miniMe?.stop()
        pictureMotion?.stop()
        super.onPause()
    }

    override fun onDestroy() {
        stateText.removeCallbacks(closeAfterEnd)
        CarmenSession.unobserve(render)
        clips?.release()
        if (isFinishing) WakeWordService.send(this, WakeWordService.ACTION_SESSION_ENDED)
        super.onDestroy()
    }

    private companion object {
        const val CLOSE_AFTER_END_MS = 3_000L
    }
}
