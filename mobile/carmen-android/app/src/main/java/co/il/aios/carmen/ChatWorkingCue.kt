package co.il.aios.carmen

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Log

/**
 * A soft cue in the text chat while the agent works: the typing sound at low volume, and a light
 * tick now and then. Every row that shows the agent working takes a hold ([hold]) and gives it
 * back ([release]); the cue runs while any hold is open. With [TypingSound] off only the tick is
 * left. Main thread only.
 */
class ChatWorkingCue(context: Context) {
    private val app = context.applicationContext
    private val main = Handler(Looper.getMainLooper())
    private var holds = 0
    private var player: MediaPlayer? = null

    private val tick = object : Runnable {
        override fun run() {
            vibrate()
            main.postDelayed(this, TICK_EVERY_MS)
        }
    }

    fun hold() {
        holds++
        if (holds == 1) begin()
    }

    fun release() {
        if (holds == 0) return
        holds--
        if (holds == 0) end()
    }

    /** Silences the cue whatever the holds, for a screen that leaves the foreground. */
    fun stopAll() {
        holds = 0
        end()
    }

    private fun begin() {
        if (player == null && TypingSound.isOn(app)) {
            player = runCatching { MediaPlayer.create(app, R.raw.carmen_typing, ATTRIBUTES, 0) }
                .onFailure { Log.w(TAG, "The working sound failed to load", it) }
                .getOrNull()
                ?.apply {
                    isLooping = true
                    setVolume(VOLUME, VOLUME)
                    start()
                }
        }
        main.postDelayed(tick, FIRST_TICK_MS)
    }

    private fun end() {
        main.removeCallbacks(tick)
        player?.runCatching { stop() }
        player?.release()
        player = null
    }

    private fun vibrate() {
        val vibrator = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S) {
            (app.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
        } else {
            @Suppress("DEPRECATION") app.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        }
        vibrator?.runCatching {
            if (hasVibrator()) vibrate(VibrationEffect.createOneShot(TICK_MS, TICK_AMPLITUDE))
        }
    }

    private companion object {
        const val TAG = "ChatWorkingCue"
        const val VOLUME = 0.15f
        const val FIRST_TICK_MS = 3_000L
        const val TICK_EVERY_MS = 6_000L
        const val TICK_MS = 25L
        const val TICK_AMPLITUDE = 60

        val ATTRIBUTES: AudioAttributes = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
    }
}
