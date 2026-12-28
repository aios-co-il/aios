package co.il.aios.carmen

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Typeface
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ReplacementSpan
import android.util.TypedValue

/**
 * The number of unread messages after a conversation's name, on a round badge as in WhatsApp. It
 * is part of the text, so it shows the same in the chat's header and in the menu of projects.
 */
object UnreadBadge {
    private const val MAX_SHOWN = 99

    /** What the badge says for [count] messages, or null when it does not show. */
    fun text(count: Int): String? = when {
        count <= 0 -> null
        count > MAX_SHOWN -> "$MAX_SHOWN+"
        else -> count.toString()
    }

    /** [name] with the badge of [count] after it. */
    fun label(context: Context, name: String, count: Int): CharSequence {
        val number = text(count) ?: return name
        return SpannableStringBuilder(name).append("  ").append(number, Badge(context), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    }

    /** What a screen reader says for [name] with [count] unread messages. */
    fun spoken(context: Context, name: String, count: Int): String =
        if (count > 0) context.getString(R.string.chat_project_unread, name, count) else name

    /** Draws its text on a filled circle, which widens into a pill for a longer number. */
    private class Badge(context: Context) : ReplacementSpan() {
        private val height = sp(context, 18f)
        private val sidePadding = sp(context, 5f)
        private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = context.getColor(R.color.carmen_primary) }
        private val digits = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = context.getColor(R.color.carmen_background)
            textSize = sp(context, 12f)
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        }

        override fun getSize(paint: Paint, text: CharSequence, start: Int, end: Int, fm: Paint.FontMetricsInt?): Int {
            // The badge fits the name's own line, so the line keeps its height.
            if (fm != null) paint.getFontMetricsInt(fm)
            return width(text, start, end).toInt()
        }

        override fun draw(canvas: Canvas, text: CharSequence, start: Int, end: Int, x: Float, top: Int, y: Int, bottom: Int, paint: Paint) {
            val width = width(text, start, end)
            val middle = y + (paint.ascent() + paint.descent()) / 2
            canvas.drawRoundRect(x, middle - height / 2, x + width, middle + height / 2, height / 2, height / 2, fill)
            val baseline = middle - (digits.ascent() + digits.descent()) / 2
            canvas.drawText(text, start, end, x + width / 2, baseline, digits)
        }

        private fun width(text: CharSequence, start: Int, end: Int): Float =
            maxOf(height, digits.measureText(text, start, end) + 2 * sidePadding)

        private fun sp(context: Context, value: Float): Float =
            TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, value, context.resources.displayMetrics)
    }
}
