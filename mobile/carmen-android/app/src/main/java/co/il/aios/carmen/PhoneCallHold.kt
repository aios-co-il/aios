package co.il.aios.carmen

import android.content.Context
import android.media.AudioManager
import android.os.Build
import androidx.annotation.RequiresApi

/**
 * What a phone call does to a live conversation, by the phone's audio mode: ringing or talking
 * on the phone mutes the conversation, and the phone call's end unmutes it, unless the user had
 * muted it themselves. Pure, so it is tested without a phone.
 */
object PhoneCallHold {

    enum class Step { HOLD, RESUME, NONE }

    private val PHONE_MODES = setOf(AudioManager.MODE_RINGTONE, AudioManager.MODE_IN_CALL, AudioManager.MODE_CALL_SCREENING)

    fun next(mode: Int, held: Boolean, muted: Boolean): Step = when {
        mode in PHONE_MODES && !muted -> Step.HOLD
        mode == AudioManager.MODE_NORMAL && held -> Step.RESUME
        else -> Step.NONE
    }
}

/** Tells [onMode] each change of the phone's audio mode while started; Android 12 and later. */
@RequiresApi(Build.VERSION_CODES.S)
class PhoneCallWatch(private val context: Context, onMode: (Int) -> Unit) : AutoCloseable {
    private val audio = context.getSystemService(AudioManager::class.java)
    private val listener = AudioManager.OnModeChangedListener { onMode(it) }

    fun start() = audio.addOnModeChangedListener(context.mainExecutor, listener)

    override fun close() = audio.removeOnModeChangedListener(listener)
}
