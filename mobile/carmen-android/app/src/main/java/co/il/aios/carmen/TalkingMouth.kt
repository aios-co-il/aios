package co.il.aios.carmen

import android.graphics.Canvas
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.drawable.Drawable
import android.widget.ImageView

/**
 * לילו's and זומי's mouth while they speak: an open mouth drawn over the picture's own smile, its
 * height following the voice ([open], 0..1), so the lips move with what is said. Closed, nothing
 * is drawn and the picture's smile shows. Added to the picture's overlay, it follows the picture's
 * scale and position ([ImageView.getImageMatrix]).
 */
class TalkingMouth private constructor(private val view: ImageView, private val spot: Spot) : Drawable() {

    /** Where the smile is on a picture, as fractions of its width and height: centre, width, height. */
    data class Spot(val centerX: Float, val centerY: Float, val width: Float, val height: Float)

    var open = 0f
        set(value) {
            val next = value.coerceIn(0f, 1f)
            if (next == field) return
            field = next
            invalidateSelf()
        }

    private val mouthPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = MOUTH }
    private val tonguePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = TONGUE }
    private val oval = RectF()
    private val points = FloatArray(4)

    override fun draw(canvas: Canvas) {
        if (open < SHOWN_FROM) return
        val picture = view.drawable ?: return
        val (w, h) = picture.intrinsicWidth.toFloat() to picture.intrinsicHeight.toFloat()
        val (width, height) = size(spot, open)
        val centerY = spot.centerY + spot.height * 0.15f
        points[0] = (spot.centerX - width / 2) * w
        points[1] = (centerY - height / 2) * h
        points[2] = (spot.centerX + width / 2) * w
        points[3] = (centerY + height / 2) * h
        view.imageMatrix.mapPoints(points)
        val left = points[0] + view.paddingLeft
        val top = points[1] + view.paddingTop
        val right = points[2] + view.paddingLeft
        val bottom = points[3] + view.paddingTop
        oval.set(left, top, right, bottom)
        canvas.drawOval(oval, mouthPaint)
        val mouthW = right - left
        val mouthH = bottom - top
        // The tongue: the lower half of a narrower oval, in the bottom of the mouth.
        oval.set(left + mouthW * 0.18f, top + mouthH * 0.05f, right - mouthW * 0.18f, bottom)
        canvas.save()
        canvas.clipRect(left, top + mouthH * 0.55f, right, bottom)
        canvas.drawOval(oval, tonguePaint)
        canvas.restore()
    }

    override fun setAlpha(alpha: Int) {
        mouthPaint.alpha = alpha
        tonguePaint.alpha = alpha
    }

    override fun setColorFilter(colorFilter: ColorFilter?) {
        mouthPaint.colorFilter = colorFilter
        tonguePaint.colorFilter = colorFilter
    }

    @Deprecated("Deprecated in Java")
    override fun getOpacity(): Int = PixelFormat.TRANSLUCENT

    companion object {
        private const val MOUTH = 0xFF3A2226.toInt()
        private const val TONGUE = 0xFFD9787E.toInt()
        private const val SHOWN_FROM = 0.04f

        /**
         * The smile on each picture, measured on its 1024×1536 file. A new picture gets a line
         * here; one without a line keeps its smile and simply does not talk.
         */
        private val SPOTS = mapOf(
            R.drawable.carmen_lilo to Spot(0.4746f, 0.4919f, 0.0547f, 0.0111f),
            R.drawable.lilo_marketing_manager to Spot(0.4746f, 0.4919f, 0.0547f, 0.0111f),
            R.drawable.lilo_web_builder to Spot(0.5078f, 0.5218f, 0.0547f, 0.0111f),
            R.drawable.lilo_automator to Spot(0.5146f, 0.5020f, 0.0449f, 0.0091f),
            R.drawable.carmen_zumi to Spot(0.4727f, 0.3874f, 0.1133f, 0.0221f),
        )

        /** A mouth on [view]'s overlay for [picture], or null when the picture has no known smile. */
        fun attach(view: ImageView, picture: Int): TalkingMouth? {
            val spot = SPOTS[picture] ?: return null
            return TalkingMouth(view, spot).also { mouth ->
                view.overlay.add(mouth)
                view.addOnLayoutChangeListener { v, _, _, _, _, _, _, _, _ -> mouth.setBounds(0, 0, v.width, v.height) }
                mouth.setBounds(0, 0, view.width, view.height)
            }
        }

        /**
         * The mouth's width and height as fractions of the picture, at [open] 0..1: as wide as the
         * smile, and from a little taller than the smile line (so it covers it) to wide open.
         */
        fun size(spot: Spot, open: Float): Pair<Float, Float> {
            val height = maxOf(spot.height * 1.6f, spot.width * (0.18f + 0.55f * open) * 2f / 3f)
            return spot.width to height
        }

        /** One frame of the mouth following [target]: it opens at once on a syllable and closes softly. */
        fun follow(current: Float, target: Float): Float = current + (target - current) * if (target > current) ATTACK else RELEASE

        private const val ATTACK = 0.6f
        private const val RELEASE = 0.25f
    }
}
