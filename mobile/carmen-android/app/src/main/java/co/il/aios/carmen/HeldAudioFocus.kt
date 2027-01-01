package co.il.aios.carmen

import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Handler
import android.os.Looper
import android.util.Log

/**
 * Pauses other apps' sound (music on the phone, a Bluetooth speaker or the car) from [take] to
 * [release]. Two of these may overlap: the music comes back once the last one is released.
 * [usage] is an [AudioAttributes] usage.
 */
class HeldAudioFocus(private val audioManager: AudioManager, usage: Int) {
    private val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE)
        .setAudioAttributes(
            AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build(),
        )
        .setOnAudioFocusChangeListener(
            { change -> Log.i(TAG, "audio focus changed: $change") },
            Handler(Looper.getMainLooper()),
        )
        .build()

    fun take() {
        if (audioManager.requestAudioFocus(request) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
            Log.w(TAG, "audio focus refused; the call goes on, other sound may keep playing")
        }
    }

    /** Does nothing when it is not held. */
    fun release() {
        audioManager.abandonAudioFocusRequest(request)
    }

    private companion object {
        const val TAG = "CarmenCallAudio"
    }
}
