package co.il.aios.carmen

import android.content.Context
import android.graphics.Outline
import android.view.Gravity
import android.view.View
import android.view.ViewOutlineProvider
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout

/** The assistant's bubble with her small round avatar beside it, in place of a project's emoji. */
object AuthorRow {
    private const val AVATAR_DP = 26

    fun wrap(context: Context, bubble: View, project: ProjectRoute?, author: String): View {
        val size = (AVATAR_DP * context.resources.displayMetrics.density).toInt()
        val avatar = ImageView(context).apply {
            scaleType = ImageView.ScaleType.CENTER_CROP
            outlineProvider = object : ViewOutlineProvider() {
                override fun getOutline(view: View, outline: Outline) = outline.setOval(0, 0, view.width, view.height)
            }
            clipToOutline = true
            // The header is gone from the text, so the avatar names who answered.
            contentDescription = author
            CarmenLook.showAvatar(this, project)
        }
        return LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.BOTTOM
            // RTL: her bubbles sit on the left, so the avatar comes after the bubble, at the edge.
            // The bubble wraps inside the room left after the avatar, so a long one never pushes it out.
            val slot = FrameLayout(context).apply {
                addView(bubble, FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM or Gravity.END))
            }
            addView(slot, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
            addView(avatar, LinearLayout.LayoutParams(size, size).apply { marginStart = size / 4 })
        }
    }
}
