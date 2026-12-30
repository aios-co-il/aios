package co.il.aios.carmen

import android.media.AudioAttributes
import android.media.Ringtone
import android.media.RingtoneManager
import android.widget.Button
import androidx.annotation.IdRes
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity

/** The settings' reminder sounds: a button for each kind, opening the list of sounds. */
class ReminderSoundSection(private val activity: AppCompatActivity) {

    private var playing: Ringtone? = null

    /** Called whenever the settings show: a sound may have been changed by voice since the last time. */
    fun bind() {
        bind(R.id.reminder_sound_general, ReminderKind.GENERAL)
        bind(R.id.reminder_sound_meeting, ReminderKind.MEETING)
        bind(R.id.reminder_sound_urgent, ReminderKind.URGENT)
    }

    /** Stops a sound that is being tried. */
    fun stop() {
        playing?.stop()
        playing = null
    }

    private fun bind(@IdRes id: Int, kind: ReminderKind) {
        val button = activity.findViewById<Button>(id)
        button.setOnClickListener { pick(kind) { show(button, kind) } }
        show(button, kind)
    }

    private fun show(button: Button, kind: ReminderKind) {
        button.text = activity.getString(R.string.reminder_sound_current, kind.label, ReminderSounds.of(activity, kind).title)
    }

    /** A tap on a sound plays it; only "שמירה" keeps it. */
    private fun pick(kind: ReminderKind, onSaved: () -> Unit) {
        val sounds = ReminderSound.entries
        var picked = ReminderSounds.of(activity, kind)
        AlertDialog.Builder(activity)
            .setTitle(kind.label)
            .setSingleChoiceItems(sounds.map { it.title }.toTypedArray(), sounds.indexOf(picked)) { _, which ->
                picked = sounds[which]
                play(picked)
            }
            .setPositiveButton(R.string.vault_save) { _, _ ->
                ReminderSounds.set(activity, kind, picked)
                onSaved()
            }
            .setNegativeButton(R.string.recordings_cancel, null)
            .setOnDismissListener { stop() }
            .show()
    }

    private fun play(sound: ReminderSound) {
        stop()
        playing = RingtoneManager.getRingtone(activity, sound.uri(activity))?.apply {
            audioAttributes = Notifications.REMINDER_AUDIO
            play()
        }
    }
}
