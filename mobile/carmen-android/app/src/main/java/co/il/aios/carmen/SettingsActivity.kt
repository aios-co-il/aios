package co.il.aios.carmen

import android.Manifest
import android.app.NotificationManager
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.net.toUri
import kotlin.concurrent.thread

/**
 * The settings tab: dark or light mode, the typing sound, reminder sounds, listening on/off, Carmen's voice, AIOS sign-in, the app's organization, the
 * Command Center, the password vault, setup shortcuts, counters and log export.
 */
class SettingsActivity : AppCompatActivity() {

    private val handler = Handler(Looper.getMainLooper())
    private lateinit var log: EventLog
    private lateinit var statusText: TextView
    private lateinit var countersText: TextView
    private lateinit var toggleButton: Button
    private lateinit var accountSection: AccountSection
    private lateinit var voiceButton: Button
    private lateinit var voicePreference: VoicePreference
    private lateinit var organizationPicker: OrganizationPicker
    private val reminderSounds = ReminderSoundSection(this)

    private val refresh = object : Runnable {
        override fun run() {
            render()
            handler.postDelayed(this, REFRESH_MS)
        }
    }

    private val permissionRequest =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
            if (hasMicPermission()) WakeWordService.start(this)
            else Toast.makeText(this, R.string.mic_permission_needed, Toast.LENGTH_LONG).show()
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_settings)
        keepClearOfSystemBars()
        bindTabs(AppTab.SETTINGS)
        backToChat()
        Notifications.createChannels(this)
        log = EventLog(this)
        statusText = findViewById(R.id.status_text)
        countersText = findViewById(R.id.counters_text)
        toggleButton = findViewById(R.id.toggle_button)
        toggleButton.setOnClickListener { toggleListening() }
        findViewById<Button>(R.id.battery_button).setOnClickListener {
            startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
        }
        findViewById<Button>(R.id.full_screen_button).setOnClickListener { openFullScreenSetting() }
        findViewById<Button>(R.id.call_bubble_button).setOnClickListener {
            startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, "package:$packageName".toUri()))
        }
        findViewById<Button>(R.id.export_button).setOnClickListener { exportLog() }
        findViewById<Button>(R.id.command_center_button).setOnClickListener {
            startActivity(Intent(this, CommandCenterActivity::class.java))
        }
        findViewById<Button>(R.id.vault_button).setOnClickListener {
            startActivity(Intent(this, VaultActivity::class.java))
        }
        accountSection = AccountSection(this, onSignedOut = ::renderAccountChoices)
        voicePreference = VoicePreference(this)
        // Another organization has its own stored voice: show it once read.
        organizationPicker = OrganizationPicker(this, findViewById(R.id.organization_button), onVoiceChanged = ::renderVoice)
        voiceButton = findViewById(R.id.voice_button)
        voiceButton.setOnClickListener { pickVoice() }
        bindColorMode()
        bindTypingSound()
        reminderSounds.bind()
        findViewById<Button>(R.id.clear_button).setOnClickListener {
            log.clear()
            render()
        }
    }

    override fun onResume() {
        super.onResume()
        WakeWordService.resumeIfEnabled(this)
        accountSection.render()
        organizationPicker.render()
        // The voice may have been picked on the web meanwhile: show the cached one now, and
        // the row's once it is read.
        renderVoiceLabels()
        renderVoice()
        OrganizationPicker.refreshFor(this, AiosAccount(this), onLookChanged = ::renderVoiceLabels, onVoiceChanged = ::renderVoice)
        handler.post(refresh)
    }

    override fun onPause() {
        handler.removeCallbacks(refresh)
        reminderSounds.stop()
        super.onPause()
    }

    /** Dark or light: the picked one is filled, and a tap on the other redraws the app in it. */
    private fun bindColorMode() {
        val current = AppColorMode.stored(this)
        mapOf(R.id.mode_dark to AppColorMode.DARK, R.id.mode_light to AppColorMode.LIGHT).forEach { (id, mode) ->
            val chip = findViewById<Button>(id)
            chip.isSelected = mode == current
            chip.setOnClickListener { if (mode != current) AppColorMode.choose(this, mode) }
        }
    }

    /** Typing while the assistant checks something: heard or not, from the next time it checks. */
    private fun bindTypingSound() {
        val chips = mapOf(findViewById<Button>(R.id.typing_sound_on) to true, findViewById<Button>(R.id.typing_sound_off) to false)
        fun show() = chips.forEach { (chip, on) -> chip.isSelected = on == TypingSound.isOn(this) }

        chips.forEach { (chip, on) ->
            chip.setOnClickListener {
                TypingSound.set(this, on)
                show()
            }
        }
        show()
    }

    private fun toggleListening() {
        if (ListeningPrefs.isEnabled(this)) {
            WakeWordService.turnOff(this)
            return
        }
        val needed = buildList {
            add(Manifest.permission.RECORD_AUDIO)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) add(Manifest.permission.POST_NOTIFICATIONS)
        }.filter { ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED }
        if (needed.isEmpty()) WakeWordService.start(this) else permissionRequest.launch(needed.toTypedArray())
    }

    private fun hasMicPermission() =
        ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    private fun openFullScreenSetting() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startActivity(
                Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, "package:$packageName".toUri()),
            )
        } else {
            Toast.makeText(this, R.string.full_screen_not_needed, Toast.LENGTH_SHORT).show()
        }
    }

    /** Loads the server's voice list and stores the user's pick in their row, for every surface. */
    private fun pickVoice() {
        val account = AiosAccount(this)
        if (!account.isSignedIn) {
            val signInFirst = CarmenLook.voice(this).line(getString(R.string.sign_in_to_talk))
            Toast.makeText(this, signInFirst, Toast.LENGTH_SHORT).show()
            return
        }
        Toast.makeText(this, R.string.voice_loading, Toast.LENGTH_SHORT).show()
        thread(name = "carmen-voices") {
            val choices = runCatching { VoicePreference.loadChoices(account) }
            runOnUiThread {
                if (isFinishing) return@runOnUiThread
                choices.onSuccess(::showVoiceDialog).onFailure {
                    Toast.makeText(this, getString(R.string.voice_load_failed, it.message), Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    /**
     * Two steps (aios#1751): first the engine (OpenAI or ElevenLabs), then a voice of that
     * engine. "Carmen's default" stays first in the engine step; it is null and clears the pick.
     */
    private fun showVoiceDialog(choices: List<VoicePreference.Choice>) {
        val engines = VoiceEngines.of(choices)
        val labels = listOf(CarmenLook.voice(this).line(getString(R.string.voice_default_option))) +
            engines.map { getString(if (it == LiveConversation.ELEVENLABS) R.string.voice_engine_elevenlabs else R.string.voice_engine_openai) }
        val selected = voicePreference.picked
        val current = if (selected == null) 0 else engines.indexOf(selected.provider) + 1
        AlertDialog.Builder(this)
            .setTitle(R.string.voice_engine_title)
            .setSingleChoiceItems(labels.toTypedArray(), current) { dialog, which ->
                dialog.dismiss()
                if (which == 0) saveVoice(null) else showEngineVoices(VoiceEngines.voicesOf(choices, engines[which - 1]))
            }
            .show()
    }

    /** The voices of one engine; picking one stores it. */
    private fun showEngineVoices(voices: List<VoicePreference.Choice>) {
        val current = voices.indexOfFirst { it.id == voicePreference.selected.id }
        AlertDialog.Builder(this)
            .setTitle(CarmenLook.voice(this).line(getString(R.string.voice_title)))
            .setSingleChoiceItems(voices.map { it.label }.toTypedArray(), current) { dialog, which ->
                saveVoice(voices[which])
                dialog.dismiss()
            }
            .show()
    }

    /** Writes the pick to the user's row; a failed write says so and keeps the voice as it was. */
    private fun saveVoice(choice: VoicePreference.Choice?) {
        thread(name = "carmen-voice-save") {
            val saved = runCatching { voicePreference.select(choice) }
            runOnUiThread {
                if (isFinishing) return@runOnUiThread
                saved.onSuccess {
                    renderVoice()
                    val voice = CarmenLook.voice(this)
                    val message = voice.line(
                        if (choice == null) getString(R.string.voice_saved_default)
                        else getString(R.string.voice_saved, choice.label),
                    )
                    Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
                }.onFailure {
                    Log.w(TAG, "Storing the voice pick failed", it)
                    Toast.makeText(this, R.string.voice_save_failed, Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    /** What belongs to the signed-in account: its organization and its voice. */
    private fun renderAccountChoices() {
        organizationPicker.render()
        renderVoice()
    }

    private fun renderVoiceLabels() {
        val voice = CarmenLook.voice(this)
        findViewById<TextView>(R.id.settings_title).text = voice.line(getString(R.string.title))
        findViewById<TextView>(R.id.organization_note).text = voice.line(getString(R.string.organization_note))
        findViewById<TextView>(R.id.voice_title).text = voice.line(getString(R.string.voice_title))
        renderVoice()
    }

    private fun renderVoice() {
        val label = voicePreference.picked?.label?.takeIf { it.isNotEmpty() }
        voiceButton.text = if (label == null) {
            CarmenLook.voice(this).line(getString(R.string.voice_default))
        } else {
            getString(R.string.voice_current, label)
        }
    }

    private fun exportLog() {
        val send = Intent(Intent.ACTION_SEND)
            .setType("text/plain")
            .putExtra(Intent.EXTRA_SUBJECT, CarmenLook.voice(this).line(getString(R.string.export_subject)))
            .putExtra(Intent.EXTRA_TEXT, log.export())
        startActivity(Intent.createChooser(send, getString(R.string.export_log)))
    }

    private fun render() {
        val status = WakeWordService.status
        statusText.text = CarmenLook.voice(this).line(
            getString(
                when (status) {
                    WakeWordService.Status.STOPPED -> R.string.status_stopped
                    WakeWordService.Status.STARTING -> R.string.status_starting
                    WakeWordService.Status.ARMED -> R.string.status_armed
                    WakeWordService.Status.ACTIVE -> R.string.status_active
                },
            ),
        )
        toggleButton.setText(
            if (ListeningPrefs.isEnabled(this)) R.string.stop_listening else R.string.start_listening,
        )
        countersText.text = getString(
            R.string.counters,
            log.count(EventLog.Event.WAKE_DETECTED),
            log.count(EventLog.Event.FALSE_ACTIVATION),
            log.count(EventLog.Event.WAKE_IGNORED),
            fullScreenAllowedLabel(),
        )
    }

    private fun fullScreenAllowedLabel(): String {
        val allowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE ||
            getSystemService(NotificationManager::class.java).canUseFullScreenIntent()
        return getString(if (allowed) R.string.yes else R.string.no)
    }

    private companion object {
        const val REFRESH_MS = 1_000L
        const val TAG = "SettingsActivity"
    }
}
