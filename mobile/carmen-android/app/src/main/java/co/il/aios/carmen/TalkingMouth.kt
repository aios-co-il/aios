package co.il.aios.carmen

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.drawable.BitmapDrawable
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
    private val skinPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val oval = RectF()
    private val points = FloatArray(4)
    private var skin: Int? = null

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
        val mouthW = right - left
        val mouthH = bottom - top
        coverLips(canvas, (left + right) / 2, (top + bottom) / 2, mouthW, mouthH, w, h)
        oval.set(left, top, right, bottom)
        canvas.drawOval(oval, mouthPaint)
        // The tongue: the lower half of a narrower oval, in the bottom of the mouth.
        oval.set(left + mouthW * 0.18f, top + mouthH * 0.05f, right - mouthW * 0.18f, bottom)
        canvas.save()
        canvas.clipRect(left, top + mouthH * 0.55f, right, bottom)
        canvas.drawOval(oval, tonguePaint)
        canvas.restore()
    }

    /**
     * The skin over the picture's own lips: a soft patch of the colour beside the mouth, solid in
     * the middle and fading at its edge, fading in as the mouth starts to open.
     */
    private fun coverLips(canvas: Canvas, cx: Float, cy: Float, mouthW: Float, mouthH: Float, w: Float, h: Float) {
        val colour = skin ?: sampleSkin().also { skin = it } ?: return
        points[0] = spot.width * w
        points[1] = spot.height * h
        points[2] = 0f
        points[3] = 0f
        view.imageMatrix.mapPoints(points)
        val lipsW = kotlin.math.abs(points[0] - points[2])
        val lipsH = kotlin.math.abs(points[1] - points[3])
        val radiusX = maxOf(mouthW, lipsW) * COVER_WIDTH / 2
        val radiusY = maxOf(mouthH, lipsH * COVER_LIPS_HEIGHT) * COVER_HEIGHT / 2
        val shown = (open / FADE_IN).coerceIn(0f, 1f)
        val solid = Color.argb((255 * shown).toInt(), Color.red(colour), Color.green(colour), Color.blue(colour))
        val clear = Color.argb(0, Color.red(colour), Color.green(colour), Color.blue(colour))
        skinPaint.shader = RadialGradient(0f, 0f, 1f, intArrayOf(solid, solid, clear), floatArrayOf(0f, 0.6f, 1f), Shader.TileMode.CLAMP)
        canvas.save()
        canvas.translate(cx, cy)
        canvas.scale(radiusX, radiusY)
        canvas.drawCircle(0f, 0f, 1f, skinPaint)
        canvas.restore()
    }

    /** The skin beside the mouth on the picture itself: the average of a few points left and right of it. */
    private fun sampleSkin(): Int? {
        val bitmap = (view.drawable as? BitmapDrawable)?.bitmap ?: return null
        val samples = listOf(-1, 1).flatMap { side -> listOf(-0.5f, 0f, 0.5f).map { dy -> side to dy } }.mapNotNull { (side, dy) ->
            val x = ((spot.centerX + side * spot.width * SAMPLE_SIDE) * bitmap.width).toInt()
            val y = ((spot.centerY + dy * spot.height * 2) * bitmap.height).toInt()
            if (x in 0 until bitmap.width && y in 0 until bitmap.height) bitmap.getPixel(x, y) else null
        }
        if (samples.isEmpty()) return null
        return Color.rgb(samples.sumOf { Color.red(it) } / samples.size, samples.sumOf { Color.green(it) } / samples.size, samples.sumOf { Color.blue(it) } / samples.size)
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
        // The skin patch: wider than the lips, taller than the painted smile line, faded in by this opening.
        private const val COVER_WIDTH = 1.45f
        private const val COVER_HEIGHT = 1.5f
        private const val COVER_LIPS_HEIGHT = 3f
        private const val FADE_IN = 0.15f
        // Skin is read this many smile widths from the smile's centre, beside the mouth.
        private const val SAMPLE_SIDE = 0.85f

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
