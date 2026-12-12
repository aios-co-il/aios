package co.il.aios.carmen

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity

/**
 * What a live conversation and wake word listening need, asked in one prompt: the microphone,
 * contacts and calls (Carmen finds contacts and calls), and on Android 13+ notifications.
 * Create it while the screen is created, as Android requires of a permission request.
 */
class LivePermissions(private val activity: AppCompatActivity) {

    private var afterGrant: (() -> Unit)? = null

    private val request =
        activity.registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
            if (micGranted()) afterGrant?.invoke()
            else Toast.makeText(activity, R.string.mic_permission_needed, Toast.LENGTH_LONG).show()
            afterGrant = null
        }

    /** Runs [action] once the microphone (and the rest, when the user allows them) are allowed. */
    fun withMic(action: () -> Unit) {
        val needed = buildList {
            add(Manifest.permission.RECORD_AUDIO)
            add(Manifest.permission.READ_CONTACTS)
            add(Manifest.permission.CALL_PHONE)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) add(Manifest.permission.POST_NOTIFICATIONS)
        }.filter { activity.checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
        if (needed.isEmpty()) {
            action()
        } else {
            afterGrant = action
            request.launch(needed.toTypedArray())
        }
    }

    private fun micGranted() = activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
}
