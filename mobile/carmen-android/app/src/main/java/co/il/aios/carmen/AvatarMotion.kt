package co.il.aios.carmen

import android.view.Choreographer
import android.view.View
import kotlin.math.sin

/**
 * A still picture of the assistant that lives: it breathes (a slow, even scale, so it never looks
 * squashed) and, on the call screen, swells and bobs a little with her voice while she speaks
 * ([CarmenSession.voiceLevel]), its [mouth] opening and closing with each syllable. Runs on the
 * frame clock until [stop] or the view leaves the screen.
 */
class AvatarMotion(
    private val view: View,
    private val followVoice: Boolean = false,
    private val mouth: TalkingMouth? = null,
) : Choreographer.FrameCallback {
    private var running = false
    private var voice = 0f

    fun start() {
        if (running) return
        running = true
        Choreographer.getInstance().postFrameCallback(this)
    }

    fun stop() {
        running = false
        Choreographer.getInstance().removeFrameCallback(this)
        view.scaleX = 1f
        view.scaleY = 1f
        view.translationY = 0f
        mouth?.open = 0f
    }

    override fun doFrame(frameTimeNanos: Long) {
        if (!running) return
        val seconds = frameTimeNanos / 1_000_000_000.0
        val target = if (followVoice && CarmenSession.snapshot.state == CarmenSession.State.SPEAKING) CarmenSession.voiceLevel else 0f
        voice += (target - voice) * if (target > voice) ATTACK else RELEASE
        mouth?.let { it.open = TalkingMouth.follow(it.open, target) }
        val (scale, lift) = pose(seconds, voice)
        view.scaleX = scale
        view.scaleY = scale
        view.translationY = -lift * view.resources.displayMetrics.density
        Choreographer.getInstance().postFrameCallback(this)
    }

    companion object {
        private const val ATTACK = 0.5f
        private const val RELEASE = 0.1f

        /** The scale (the same on both axes) and the lift in dp at [seconds], with [voice] 0..1. */
        fun pose(seconds: Double, voice: Float): Pair<Float, Float> {
            val breath = sin(seconds * BREATHS_PER_SECOND * 2 * Math.PI).toFloat()
            // The voice only nudges her: a face that grows toward the user at each word is too much.
            val scale = 1f + 0.02f * breath + 0.008f * voice
            val lift = 1.5f * breath.coerceAtLeast(0f) + 1f * voice
            return scale to lift
        }

        private const val BREATHS_PER_SECOND = 0.25
    }
}
