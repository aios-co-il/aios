package co.il.aios.carmen

import android.content.Context
import android.graphics.Outline
import android.view.Gravity
import android.view.View
import android.view.ViewOutlineProvider
import android.widget.ImageView
import android.widget.LinearLayout

/** The assistant's bubble with her small round avatar beside it, in place of a project's emoji. */
object AuthorRow {
    private const val AVATAR_DP = 26

    fun wrap(context: Context, bubble: View, project: ProjectRoute?): View {
        val size = (AVATAR_DP * context.resources.displayMetrics.density).toInt()
        val avatar = ImageView(context).apply {
            scaleType = ImageView.ScaleType.CENTER_CROP
            outlineProvider = object : ViewOutlineProvider() {
                override fun getOutline(view: View, outline: Outline) = outline.setOval(0, 0, view.width, view.height)
            }
            clipToOutline = true
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            CarmenLook.showAvatar(this, project)
        }
        return LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.BOTTOM
            // RTL: her bubbles sit on the left, so the avatar comes after the bubble, at the edge.
            addView(bubble, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT))
            addView(avatar, LinearLayout.LayoutParams(size, size).apply { marginStart = size / 4 })
        }
    }
}
