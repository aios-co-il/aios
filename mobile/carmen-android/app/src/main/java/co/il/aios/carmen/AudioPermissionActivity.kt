package co.il.aios.carmen

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts

/** Shows Android's request to read sound files, the first time a call recording is asked for ([ShareCallRecording]). */
class AudioPermissionActivity : ComponentActivity() {
    private val request = registerForActivityResult(ActivityResultContracts.RequestPermission()) { finish() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) request.launch(ShareCallRecording.AUDIO_PERMISSION)
    }
}
