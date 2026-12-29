package co.il.aios.carmen

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.os.Handler
import android.os.Looper
import android.util.Log

/**
 * Soft typing while a call checks something: it plays as long as the call's state is THINKING
 * and stops the moment she speaks, the user is heard or the call ends. Passes every event on to
 * [next], so both voice providers get it the same way. Silent when [TypingSound] is off.
 */
class WaitingSound(context: Context, private val next: LiveConversation.Listener) : LiveConversation.Listener {
    private val app = context.applicationContext
    private val main = Handler(Looper.getMainLooper())
    private var player: MediaPlayer? = null
    private var ended = false

    override fun onState(state: CarmenSession.State) {
        main.post { if (state == CarmenSession.State.THINKING && !ended) start() else stop() }
        next.onState(state)
    }

    override fun onTranscript(line: String) = next.onTranscript(line)

    override fun onEnded(reason: String) {
        main.post {
            ended = true
            stop()
        }
        next.onEnded(reason)
    }

    private fun start() {
        if (player != null || !TypingSound.isOn(app)) return
        player = runCatching { MediaPlayer.create(app, R.raw.carmen_typing, ATTRIBUTES, 0) }
            .onFailure { Log.w(TAG, "The waiting sound failed to load", it) }
            .getOrNull()
            ?.apply {
                isLooping = true
                setVolume(VOLUME, VOLUME)
                start()
            }
    }

    private fun stop() {
        player?.runCatching { stop() }
        player?.release()
        player = null
    }

    private companion object {
        const val TAG = "WaitingSound"

        /** Low, so talking over it stays easy. */
        const val VOLUME = 0.3f

        /** The call's own audio path, so the phone's echo canceller takes the typing out of the microphone. */
        val ATTRIBUTES: AudioAttributes = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
    }
}
