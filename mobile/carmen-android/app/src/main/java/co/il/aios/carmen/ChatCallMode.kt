package co.il.aios.carmen

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.TextView

/**
 * A live call inside the chat, with no screen of its own: her avatar grows a little and a ring
 * glows with her speech, a frame glows around the whole screen ([CallScreenFrame]), the conversation stays on screen, and a bar under it shows what she
 * hears and says with mute and hang up, shown for as long as the call runs. The chat counts as
 * the call's screen, so the floating button ([CallBubble]) appears only once the chat is left.
 */
class ChatCallMode(private val activity: Activity, private val avatar: ImageView) {
    private val glow: View = activity.findViewById(R.id.chat_glow)
    private val bar: View = activity.findViewById(R.id.chat_call_bar)
    private val caption: TextView = activity.findViewById(R.id.chat_call_caption)
    private val mute: ImageButton = activity.findViewById(R.id.chat_call_mute)
    private val portrait = CarmenPortrait(avatar, glow, fixedFrame = true)
    private val screenFrame = CallScreenFrame(activity)
    private val restingSize = avatar.layoutParams.width
    private var shown = false
    private val observer: (CarmenSession.Snapshot) -> Unit = ::show

    init {
        mute.setOnClickListener { WakeWordService.send(activity, WakeWordService.ACTION_TOGGLE_MUTE) }
        activity.findViewById<View>(R.id.chat_call_end).setOnClickListener {
            WakeWordService.send(activity, WakeWordService.ACTION_SESSION_ENDED)
        }
    }

    fun start() {
        CarmenSession.observe(observer)
        // Back to a call that was already shown: stop() halted its motion, which show() does not restart.
        if (shown) {
            portrait.start()
            screenFrame.start()
        }
        if (inCall(CarmenSession.snapshot.state)) WakeWordService.send(activity, WakeWordService.ACTION_CALL_SCREEN_SHOWN)
    }

    fun stop() {
        CarmenSession.unobserve(observer)
        portrait.stop()
        screenFrame.stop()
        if (inCall(CarmenSession.snapshot.state) && !activity.isFinishing) {
            WakeWordService.send(activity, WakeWordService.ACTION_CALL_SCREEN_HIDDEN)
        }
    }

    private fun show(snapshot: CarmenSession.Snapshot) {
        val active = inCall(snapshot.state)
        if (active != shown) {
            shown = active
            bar.visibility = if (active) View.VISIBLE else View.GONE
            glow.visibility = if (active) View.VISIBLE else View.GONE
            avatar.layoutParams = avatar.layoutParams.apply {
                width = if (active) (restingSize * CALL_SCALE).toInt() else restingSize
                height = width
            }
            if (active) portrait.start() else portrait.stop()
            if (active) screenFrame.start() else screenFrame.stop()
        }
        portrait.state = snapshot.state
        screenFrame.state = snapshot.state
        val muted = CarmenSession.micMuted
        mute.setImageResource(if (muted) R.drawable.ic_mic_off else R.drawable.ic_mic)
        mute.contentDescription = activity.getString(if (muted) R.string.call_unmute else R.string.call_mute)
        val voice = CarmenLook.voice(activity)
        caption.text = when {
            muted -> activity.getString(R.string.call_muted)
            snapshot.lines.isNotEmpty() && snapshot.state != CarmenSession.State.CONNECTING -> snapshot.lines.last()
            else -> voice.line(activity.getString(stateText(snapshot.state)))
        }
    }

    companion object {
        /** How much larger her avatar is while a call runs. */
        const val CALL_SCALE = 1.3f

        /** Brings the chat to the front, the one already open when there is one. */
        fun chatIntent(context: Context): Intent = Intent(context, ChatActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)

        fun inCall(state: CarmenSession.State) = state != CarmenSession.State.ENDED

        fun stateText(state: CarmenSession.State) = when (state) {
            CarmenSession.State.ACKNOWLEDGING -> R.string.state_acknowledging
            CarmenSession.State.CONNECTING -> R.string.state_connecting
            CarmenSession.State.LISTENING -> R.string.state_listening
            CarmenSession.State.THINKING -> R.string.state_thinking
            CarmenSession.State.SPEAKING -> R.string.state_speaking
            CarmenSession.State.ENDED -> R.string.state_ended
        }
    }
}
