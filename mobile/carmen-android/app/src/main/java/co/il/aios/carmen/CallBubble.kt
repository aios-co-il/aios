package co.il.aios.carmen

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.PixelFormat
import android.provider.Settings
import android.view.Gravity
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.ImageButton
import kotlin.math.abs

/**
 * The live call's floating button over other apps: Carmen (back to the call screen), mute and
 * hang up. Shown by the service while a call runs and its screen is not in front, only when the
 * user allowed "display over other apps" ([canShow]); the call's notification works without it.
 * Dragging Carmen moves it, and the place is kept for the next call while the app runs.
 */
class CallBubble(private val context: Context) {

    private val windows = context.getSystemService(WindowManager::class.java)
    private var view: View? = null
    private val params = WindowManager.LayoutParams(
        WindowManager.LayoutParams.WRAP_CONTENT,
        WindowManager.LayoutParams.WRAP_CONTENT,
        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
        PixelFormat.TRANSLUCENT,
    ).apply {
        gravity = Gravity.TOP or Gravity.START
        x = lastX
        y = lastY
    }
    private val showMuted: (CarmenSession.Snapshot) -> Unit = { _ -> renderMute() }

    fun show() {
        if (view != null || !canShow(context)) return
        val bubble = LayoutInflater.from(context).inflate(R.layout.call_bubble, null)
        bubble.findViewById<ImageButton>(R.id.bubble_mute).setOnClickListener {
            WakeWordService.send(context, WakeWordService.ACTION_TOGGLE_MUTE)
        }
        bubble.findViewById<ImageButton>(R.id.bubble_hang_up).setOnClickListener {
            WakeWordService.send(context, WakeWordService.ACTION_SESSION_ENDED)
        }
        dragOrOpen(bubble.findViewById(R.id.bubble_open))
        try {
            windows.addView(bubble, params)
        } catch (e: RuntimeException) {
            // The permission was taken back between the check and now: the notification stays.
            EventLog(context).record(EventLog.Event.ERROR, "Call bubble refused: ${e.message}")
            return
        }
        view = bubble
        CarmenSession.observe(showMuted)
    }

    fun hide() {
        val bubble = view ?: return
        view = null
        CarmenSession.unobserve(showMuted)
        try {
            windows.removeView(bubble)
        } catch (e: IllegalArgumentException) {
            // Android already took the window away (the permission was withdrawn mid-call).
            EventLog(context).record(EventLog.Event.ERROR, "Call bubble already gone: ${e.message}")
        }
    }

    private fun renderMute() {
        val button = view?.findViewById<ImageButton>(R.id.bubble_mute) ?: return
        button.isSelected = CarmenSession.micMuted
        button.setImageResource(if (CarmenSession.micMuted) R.drawable.ic_mic_off else R.drawable.ic_mic)
        button.contentDescription = context.getString(if (CarmenSession.micMuted) R.string.call_unmute else R.string.call_mute)
    }

    /** A drag moves the whole button; a tap without a drag opens the call screen. */
    @SuppressLint("ClickableViewAccessibility")
    private fun dragOrOpen(handle: View) {
        var startX = 0
        var startY = 0
        var touchX = 0f
        var touchY = 0f
        var dragged = false
        handle.setOnTouchListener { _, event ->
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    startX = params.x
                    startY = params.y
                    touchX = event.rawX
                    touchY = event.rawY
                    dragged = false
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = event.rawX - touchX
                    val dy = event.rawY - touchY
                    if (abs(dx) > DRAG_SLOP_PX || abs(dy) > DRAG_SLOP_PX) dragged = true
                    if (dragged) move(startX + dx.toInt(), startY + dy.toInt())
                }
                MotionEvent.ACTION_UP -> if (!dragged) openCallScreen() else remember()
            }
            true
        }
    }

    private fun move(x: Int, y: Int) {
        val bubble = view ?: return
        params.x = x
        params.y = y
        windows.updateViewLayout(bubble, params)
    }

    private fun remember() {
        lastX = params.x
        lastY = params.y
    }

    private fun openCallScreen() {
        context.startActivity(Intent(context, CarmenActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    companion object {
        private const val DRAG_SLOP_PX = 12
        private const val START_Y_PX = 300

        /** Where the button was last dragged to, for this run of the app. */
        private var lastX = 0
        private var lastY = START_Y_PX

        /** On only while a call runs and its screen is not in front. */
        fun wanted(callActive: Boolean, callScreenShown: Boolean) = callActive && !callScreenShown

        /** Whether the user allowed Carmen to draw over other apps. */
        fun canShow(context: Context) = Settings.canDrawOverlays(context)
    }
}
