package co.il.aios.carmen

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.Shader
import android.os.Build
import android.util.AttributeSet
import android.view.View
import android.widget.FrameLayout
import androidx.annotation.RequiresApi

/**
 * The chat's messages with the header floating over them. The first message starts below the
 * header, however tall it is, and the ones scrolled up pass behind it: in the open around the
 * assistant's card, and blurred like frosted glass behind the card itself. Android 11 has no
 * blur, so there the card's own tint covers them (`drawable/avatar_window`).
 */
class ChatGlassLayout(context: Context, attributes: AttributeSet) : FrameLayout(context, attributes) {
    private lateinit var messages: View
    private lateinit var header: View
    private lateinit var card: View
    private val glass = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) Glass() else null

    override fun onFinishInflate() {
        super.onFinishInflate()
        messages = findViewById(R.id.chat_scroll)
        header = findViewById(R.id.chat_header)
        card = findViewById(R.id.chat_name)
    }

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        measureChildWithMargins(header, widthMeasureSpec, 0, heightMeasureSpec, 0)
        if (messages.paddingTop != header.measuredHeight) {
            messages.setPadding(messages.paddingLeft, header.measuredHeight, messages.paddingRight, messages.paddingBottom)
        }
        super.onMeasure(widthMeasureSpec, heightMeasureSpec)
    }

    override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
        super.onLayout(changed, left, top, right, bottom)
        // The glass follows a card that moved or grew.
        if (glass != null) invalidate()
    }

    /**
     * The frosted copy is recorded with this view's own drawing, so it is drawn again when the
     * messages change or scroll, and only then: the header's motion (the assistant breathing)
     * redraws the header alone.
     */
    override fun onDescendantInvalidated(child: View, target: View) {
        super.onDescendantInvalidated(child, target)
        if (glass != null && child === messages) invalidate()
    }

    override fun drawChild(canvas: Canvas, child: View, drawingTime: Long): Boolean {
        if (glass == null || child !== messages) return super.drawChild(canvas, child, drawingTime)
        if (!canvas.isHardwareAccelerated) {
            return super.drawChild(canvas, child, drawingTime).also { glass.cover(canvas) }
        }
        val more = glass.record { super.drawChild(it, child, drawingTime) }
        glass.draw(canvas)
        return more
    }

    /** The messages as one picture, drawn as they are and once more, blurred, inside the card. */
    @RequiresApi(Build.VERSION_CODES.S)
    private inner class Glass {
        private val radius = resources.getDimension(R.dimen.chat_card_radius)
        private val picture = RenderNode("chat-messages")
        private val frosted = RenderNode("chat-glass").apply {
            val blur = BLUR_DP * resources.displayMetrics.density
            setRenderEffect(RenderEffect.createBlurEffect(blur, blur, Shader.TileMode.CLAMP))
        }
        private val area = Rect()
        private val shape = Path()
        private val ground = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = context.getColor(R.color.carmen_background) }

        fun record(drawMessages: (Canvas) -> Boolean): Boolean {
            picture.setPosition(0, 0, width, height)
            val more = try {
                drawMessages(picture.beginRecording())
            } finally {
                picture.endRecording()
            }

            findCard()
            frosted.setPosition(area)
            try {
                frosted.beginRecording().run {
                    // The blur needs a full picture: the ground first, then the messages behind the card.
                    drawColor(ground.color)
                    translate(-area.left.toFloat(), -area.top.toFloat())
                    drawRenderNode(picture)
                }
            } finally {
                frosted.endRecording()
            }
            return more
        }

        fun draw(canvas: Canvas) {
            canvas.drawRenderNode(picture)
            canvas.save()
            canvas.clipPath(shape)
            canvas.drawRenderNode(frosted)
            canvas.restore()
        }

        /** A software canvas has no blur: the messages behind the card are hidden, so the name stays readable. */
        fun cover(canvas: Canvas) {
            findCard()
            canvas.drawPath(shape, ground)
        }

        private fun findCard() {
            area.set(0, 0, card.width, card.height)
            offsetDescendantRectToMyCoords(card, area)
            shape.rewind()
            shape.addRoundRect(
                area.left.toFloat(), area.top.toFloat(), area.right.toFloat(), area.bottom.toFloat(),
                radius, radius, Path.Direction.CW,
            )
        }
    }

    private companion object {
        const val BLUR_DP = 14f
    }
}
