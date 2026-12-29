package co.il.aios.carmen

import android.animation.ObjectAnimator
import android.animation.ValueAnimator
import android.os.Handler
import android.os.Looper
import android.view.HapticFeedbackConstants
import android.view.View
import android.widget.TextView

/**
 * The assistant at work while an answer is written: the face bobs and tilts a little, and the
 * bubble shows dots that grow, alone or after a few words, until the answer's first words replace
 * them or the row leaves the screen. Every few seconds the phone gives a light tick in the hand, so work is felt too.
 */
object WorkingDots {
    val FRAMES = listOf("•", "• •", "• • •")
    private const val FRAME_MS = 400L
    private const val BOB_MS = 900L
    private const val TICK_EVERY_FRAMES = 8

    /** What the bubble shows in frame [index], after [words] when there are any. */
    fun frame(words: String, index: Int): String = if (words.isEmpty()) FRAMES[index] else "$words ${FRAMES[index]}"

    fun start(face: View, bubble: TextView, words: String = "") {
        val frames = FRAMES.indices.map { frame(words, it) }
        val bob = ObjectAnimator.ofFloat(face, View.TRANSLATION_Y, 0f, -face.resources.displayMetrics.density * 3).apply {
            duration = BOB_MS
            repeatCount = ValueAnimator.INFINITE
            repeatMode = ValueAnimator.REVERSE
            start()
        }
        val tilt = ObjectAnimator.ofFloat(face, View.ROTATION, -4f, 4f).apply {
            duration = BOB_MS * 2
            repeatCount = ValueAnimator.INFINITE
            repeatMode = ValueAnimator.REVERSE
            start()
        }
        val handler = Handler(Looper.getMainLooper())
        var frame = 0
        var ticks = 0
        val tick = object : Runnable {
            override fun run() {
                if (!bubble.isAttachedToWindow || bubble.text.toString() !in frames) {
                    bob.cancel()
                    tilt.cancel()
                    face.translationY = 0f
                    face.rotation = 0f
                    return
                }
                frame = (frame + 1) % frames.size
                bubble.text = frames[frame]
                if (++ticks % TICK_EVERY_FRAMES == 0) face.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                handler.postDelayed(this, FRAME_MS)
            }
        }
        handler.postDelayed(tick, FRAME_MS)
    }
}
