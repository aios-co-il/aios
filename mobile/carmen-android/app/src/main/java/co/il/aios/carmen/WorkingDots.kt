package co.il.aios.carmen

import android.animation.ObjectAnimator
import android.animation.ValueAnimator
import android.os.Handler
import android.os.Looper
import android.view.View
import android.widget.TextView

/**
 * The assistant at work while an answer is written: the face bobs and tilts a little, and the
 * bubble shows dots that grow, until the answer's first words replace them or the row leaves
 * the screen.
 */
object WorkingDots {
    val FRAMES = listOf("•", "• •", "• • •")
    private const val FRAME_MS = 400L
    private const val BOB_MS = 900L

    fun start(face: View, bubble: TextView) {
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
        val tick = object : Runnable {
            override fun run() {
                if (!bubble.isAttachedToWindow || bubble.text.toString() !in FRAMES) {
                    bob.cancel()
                    tilt.cancel()
                    face.translationY = 0f
                    face.rotation = 0f
                    return
                }
                frame = (frame + 1) % FRAMES.size
                bubble.text = FRAMES[frame]
                handler.postDelayed(this, FRAME_MS)
            }
        }
        handler.postDelayed(tick, FRAME_MS)
    }
}
