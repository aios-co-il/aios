package co.il.aios.carmen

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts

/** Shows Android's request to read the calendar, from the notification that a meeting rule needs it ([RingSync]). */
class CalendarPermissionActivity : ComponentActivity() {
    private val request = registerForActivityResult(ActivityResultContracts.RequestPermission()) { allowed ->
        when {
            allowed -> RingSyncReceiver.syncNow(this)
            // Refused for good: Android shows no request any more, only its settings can allow it.
            !shouldShowRequestPermissionRationale(PhoneCalendar.PERMISSION) -> openSettings()
        }
        finish()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) request.launch(PhoneCalendar.PERMISSION)
    }

    private fun openSettings() = startActivity(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)),
    )
}
