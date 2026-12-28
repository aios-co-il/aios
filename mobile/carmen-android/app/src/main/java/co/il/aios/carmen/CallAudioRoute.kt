package co.il.aios.carmen

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log

/**
 * Where a live call's sound goes, for as long as the call lasts: it takes audio focus so music
 * (in the car too) pauses instead of playing into the microphone, talks through a Bluetooth
 * headset or car when one is connected ([CallDevicePick]), and routes again when a headset
 * connects or drops in the middle of the call.
 */
class CallAudioRoute(context: Context) {
    private val audioManager = context.getSystemService(AudioManager::class.java)
    private val handler = Handler(Looper.getMainLooper())
    private val focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE)
        .setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build(),
        )
        .setOnAudioFocusChangeListener({ change -> Log.i(TAG, "audio focus changed: $change") }, handler)
        .build()
    private val devices = object : AudioDeviceCallback() {
        override fun onAudioDevicesAdded(added: Array<out AudioDeviceInfo>) = route()
        override fun onAudioDevicesRemoved(removed: Array<out AudioDeviceInfo>) = route()
    }
    private var scoStarted = false

    fun start() {
        if (audioManager.requestAudioFocus(focus) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
            Log.w(TAG, "audio focus refused; the call goes on, other sound may keep playing")
        }
        audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
        route()
        audioManager.registerAudioDeviceCallback(devices, handler)
    }

    fun stop() {
        audioManager.unregisterAudioDeviceCallback(devices)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) audioManager.clearCommunicationDevice()
        stopSco()
        @Suppress("DEPRECATION")
        audioManager.isSpeakerphoneOn = false
        audioManager.mode = AudioManager.MODE_NORMAL
        audioManager.abandonAudioFocusRequest(focus)
    }

    private fun route() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) routeByDevice() else routeLegacy()
    }

    private fun routeByDevice() {
        val available = audioManager.availableCommunicationDevices
        val device = CallDevicePick.best(available.map { it.type })?.let { available[it] } ?: return
        if (audioManager.communicationDevice?.id == device.id) return
        if (!audioManager.setCommunicationDevice(device)) Log.w(TAG, "could not route the call to ${device.type}")
        else Log.i(TAG, "call routed to device type ${device.type}")
    }

    /** Android 11: no communication-device API, so Bluetooth goes through SCO by hand. */
    @Suppress("DEPRECATION")
    private fun routeLegacy() {
        val outputs = audioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS).map { it.type }
        val bluetooth = outputs.any {
            it == AudioDeviceInfo.TYPE_BLUETOOTH_SCO || it == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP
        }
        val wired = outputs.any { it in WIRED }
        if (bluetooth && audioManager.isBluetoothScoAvailableOffCall) {
            if (!scoStarted) {
                audioManager.startBluetoothSco()
                audioManager.isBluetoothScoOn = true
                scoStarted = true
            }
            audioManager.isSpeakerphoneOn = false
            return
        }
        stopSco()
        audioManager.isSpeakerphoneOn = !wired
    }

    @Suppress("DEPRECATION")
    private fun stopSco() {
        if (!scoStarted) return
        audioManager.isBluetoothScoOn = false
        audioManager.stopBluetoothSco()
        scoStarted = false
    }

    private companion object {
        const val TAG = "CarmenCallAudio"
        val WIRED = setOf(
            AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
            AudioDeviceInfo.TYPE_USB_HEADSET,
        )
    }
}
