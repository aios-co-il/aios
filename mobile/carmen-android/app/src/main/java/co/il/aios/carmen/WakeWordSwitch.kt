package co.il.aios.carmen

import android.content.SharedPreferences
import androidx.appcompat.app.AppCompatActivity

/**
 * The home screen's wake word switch, an item of the header menu. It follows the stored choice
 * ([ListeningPrefs]) while the screen is visible, also when the choice changes elsewhere
 * (settings, the notification), and calls [onChange] so the menu shows it.
 */
class WakeWordSwitch(
    private val activity: AppCompatActivity,
    private val permissions: LivePermissions,
    private val onChange: () -> Unit,
) {
    private var observing: SharedPreferences.OnSharedPreferenceChangeListener? = null

    val isOn: Boolean get() = ListeningPrefs.isEnabled(activity)

    /** Turns listening on or off; it shows on once listening is really on, so without the microphone it stays off. */
    fun set(on: Boolean) {
        if (on == isOn) return
        if (on) permissions.withMic { WakeWordService.start(activity) } else WakeWordService.turnOff(activity)
    }

    fun start() {
        onChange()
        observing = ListeningPrefs.observe(activity) { onChange() }
    }

    fun stop() {
        observing?.let { ListeningPrefs.stopObserving(activity, it) }
        observing = null
    }
}
