package co.il.aios.carmen

import android.content.SharedPreferences
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.widget.SwitchCompat

/**
 * The home screen's wake word switch. It shows the stored choice ([ListeningPrefs]) while the
 * screen is visible, also when the choice changes elsewhere (settings, the notification).
 */
class WakeWordSwitch(private val activity: AppCompatActivity, private val permissions: LivePermissions) {
    private lateinit var switch: SwitchCompat
    private var observing: SharedPreferences.OnSharedPreferenceChangeListener? = null

    fun bind(view: SwitchCompat) {
        switch = view
        view.setOnCheckedChangeListener { _, on ->
            if (on == ListeningPrefs.isEnabled(activity)) return@setOnCheckedChangeListener
            // It moves for good once listening is really on; without the microphone it stays off.
            render()
            if (on) permissions.withMic { WakeWordService.start(activity) } else WakeWordService.turnOff(activity)
        }
    }

    fun start() {
        render()
        observing = ListeningPrefs.observe(activity, ::render)
    }

    fun stop() {
        observing?.let { ListeningPrefs.stopObserving(activity, it) }
        observing = null
    }

    private fun render() {
        switch.isChecked = ListeningPrefs.isEnabled(activity)
    }
}
