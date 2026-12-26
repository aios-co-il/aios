package co.il.aios.carmen

import android.app.Activity
import android.content.ContentResolver
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.Toast
import androidx.core.content.IntentCompat

/**
 * Receives a recording shared from another app (a WhatsApp voice note, the phone's recorder)
 * and hands it to [RecordingsActivity] in the app's own task, which asks before uploading.
 */
class ShareRecordingActivity : Activity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val uri = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java)
        when {
            // Only another app's content: a file path could name this app's private files.
            uri?.scheme != ContentResolver.SCHEME_CONTENT ->
                Toast.makeText(this, R.string.recordings_unreadable, Toast.LENGTH_LONG).show()
            !AiosAccount(this).isReady -> {
                Toast.makeText(this, R.string.recordings_sign_in, Toast.LENGTH_LONG).show()
                startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }
            else -> startActivity(
                Intent(this, RecordingsActivity::class.java)
                    .setData(uri)
                    .addFlags(
                        Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or
                            Intent.FLAG_GRANT_READ_URI_PERMISSION,
                    ),
            )
        }
        finish()
    }
}
