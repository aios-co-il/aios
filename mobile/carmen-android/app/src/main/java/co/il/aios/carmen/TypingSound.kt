package co.il.aios.carmen

import android.content.Context
import androidx.core.content.edit

/**
 * Whether typing is heard while the assistant checks something, in a call ([WaitingSound]) and in
 * the chat ([ChatWorkingCue]). Kept on this phone; it starts on. The short typing that answers the
 * wake word ([ActivationCue]) always plays.
 */
object TypingSound {
    private const val PREFS = "carmen_typing_sound"
    private const val KEY_ON = "on"

    fun isOn(context: Context): Boolean = prefs(context).getBoolean(KEY_ON, true)

    fun set(context: Context, on: Boolean) = prefs(context).edit { putBoolean(KEY_ON, on) }

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
