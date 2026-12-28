package co.il.aios.carmen

import android.app.Activity
import android.graphics.drawable.Drawable
import android.view.Choreographer
import android.view.View

/**
 * Draws [CallFrameGlow] as a frame around the whole screen while a call runs. It sits in the
 * screen's overlay, so it takes no touch and moves nothing under it.
 */
class CallScreenFrame(activity: Activity) : Choreographer.FrameCallback {
    private val host: View = activity.findViewById(android.R.id.content)
    private val frame: Drawable = checkNotNull(activity.getDrawable(R.drawable.call_screen_frame)).mutate()
    private val fit = View.OnLayoutChangeListener { view, _, _, _, _, _, _, _, _ ->
        frame.setBounds(0, 0, view.width, view.height)
    }
    var state = CarmenSession.State.CONNECTING
    private var running = false
    private var level = 0f

    fun start() {
        if (running) return
        running = true
        frame.setBounds(0, 0, host.width, host.height)
        frame.alpha = 0
        host.overlay.add(frame)
        host.addOnLayoutChangeListener(fit)
        Choreographer.getInstance().postFrameCallback(this)
    }

    fun stop() {
        if (!running) return
        running = false
        Choreographer.getInstance().removeFrameCallback(this)
        host.removeOnLayoutChangeListener(fit)
        host.overlay.remove(frame)
    }

    override fun doFrame(frameTimeNanos: Long) {
        if (!running) return
        val target = CallFrameGlow.target(state, CarmenSession.voiceLevel, CarmenSession.hearingLevel, CarmenSession.micMuted)
        // Fast attack, soft release: the frame follows the beat of the words, not a slow average.
        level += (target - level) * if (target > level) ATTACK else RELEASE
        frame.alpha = (CallFrameGlow.alpha(state, level, frameTimeNanos / 1_000_000_000.0) * 255).toInt()
        Choreographer.getInstance().postFrameCallback(this)
    }

    private companion object {
        const val ATTACK = 0.6f
        const val RELEASE = 0.12f
    }
}
