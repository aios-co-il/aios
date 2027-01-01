package co.il.aios.carmen

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.util.Log
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import kotlin.concurrent.thread

/**
 * The call the user asked to send with its text ([ShareCallRecording]): transcribes it, shows
 * the text to read and fix, and opens WhatsApp or the mail app with what the user picks.
 * Nothing leaves the screen by itself, since a call holds another person's words.
 */
class CallTranscriptActivity : AppCompatActivity() {

    private enum class State { WORKING, READY, FAILED }

    private lateinit var status: TextView
    private lateinit var transcript: EditText
    private lateinit var main: Button
    private lateinit var second: Button
    private lateinit var recording: Uri
    private lateinit var target: CallRecordingTarget
    private var state = State.WORKING

    /** The transcription on screen; an older one that ends later is dropped. */
    private var run = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_call_transcript)
        keepClearOfSystemBars(withKeyboard = true)
        status = findViewById(R.id.call_transcript_status)
        transcript = findViewById(R.id.call_transcript_text)
        main = findViewById(R.id.call_transcript_main)
        second = findViewById(R.id.call_transcript_second)
        if (!read(intent)) return finish()
        // The text box restores its own text: a call is not transcribed twice.
        if (savedInstanceState?.getBoolean(KEY_READY) == true) show(State.READY) else transcribe()
    }

    /** Asked again for the same call, only who gets it may have changed. */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val before = recording
        if (read(intent) && (recording != before || state == State.FAILED)) transcribe()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putBoolean(KEY_READY, state == State.READY)
    }

    private fun read(intent: Intent): Boolean {
        recording = intent.data ?: return false
        val via = CallRecordingVia.fromApiName(intent.getStringExtra(EXTRA_VIA)) ?: return false
        target = CallRecordingTarget(via, intent.getStringExtra(EXTRA_ADDRESS).orEmpty())
        findViewById<TextView>(R.id.call_transcript_call).text = intent.getStringExtra(EXTRA_CALL)
        findViewById<TextView>(R.id.call_transcript_target).text = when {
            target.address.isNotEmpty() -> getString(R.string.call_transcript_to, target.address, via.spoken)
            else -> getString(R.string.call_transcript_to_mail)
        }
        return true
    }

    private fun transcribe() {
        val mine = ++run
        transcript.setText("")
        show(State.WORKING)
        val file = recording
        thread(name = "carmen-call-transcript") {
            val text = runCatching {
                val copy = RecordingUploads.copy(applicationContext, file)
                try {
                    AiosAccount(applicationContext).transcribeCall(copy)
                } finally {
                    copy.file.delete()
                }
            }
            runOnUiThread {
                if (isDestroyed || mine != run) return@runOnUiThread
                text.onSuccess {
                    transcript.setText(it)
                    show(State.READY)
                }.onFailure {
                    Log.w(TAG, "Transcribing a call failed", it)
                    show(State.FAILED)
                    status.text = failure(it)
                }
            }
        }
    }

    private fun failure(error: Throwable): String = when {
        error is CallTranscriptRefused -> when (error.reason) {
            CallTranscriptRefused.Reason.DAILY_LIMIT -> getString(R.string.call_transcript_limit)
            CallTranscriptRefused.Reason.MISSING_KEY -> error.serverText ?: getString(R.string.call_transcript_failed)
            CallTranscriptRefused.Reason.FAILED -> getString(R.string.call_transcript_failed)
        }
        (error as? PickRefused)?.reason == PickRefusal.TOO_LARGE -> getString(R.string.recordings_too_large)
        error is PickRefused -> getString(R.string.recordings_unreadable)
        else -> getString(R.string.call_transcript_failed)
    }

    private fun show(now: State) {
        state = now
        val message = CallRecordingMessage(this)
        transcript.visibility = if (now == State.READY) View.VISIBLE else View.GONE
        main.visibility = if (now == State.WORKING) View.GONE else View.VISIBLE
        second.visibility = main.visibility
        when (now) {
            State.WORKING -> status.setText(R.string.call_transcript_working)
            State.READY -> {
                status.setText(R.string.call_transcript_ready)
                main.does(R.string.call_transcript_send_both) { open { message.recordingWithTranscript(recording, text(), target) } }
                second.does(R.string.call_transcript_send_text) { open { message.transcript(text(), target) } }
            }
            State.FAILED -> {
                main.does(R.string.recordings_retry, ::transcribe)
                second.does(R.string.call_transcript_send_recording) { open { message.recording(recording, target) } }
            }
        }
    }

    private fun Button.does(label: Int, action: () -> Unit) {
        setText(label)
        setOnClickListener { action() }
    }

    private fun text(): String = transcript.text.toString().trim()

    private fun open(message: () -> Intent) {
        runCatching { startActivity(message()) }.onFailure {
            Log.w(TAG, "Opening the message failed", it)
            Toast.makeText(this, getString(R.string.call_transcript_no_app, target.via.spoken), Toast.LENGTH_LONG).show()
        }
    }

    companion object {
        private const val TAG = "CallTranscript"
        private const val KEY_READY = "ready"
        private const val EXTRA_CALL = "call"
        private const val EXTRA_VIA = "via"
        private const val EXTRA_ADDRESS = "address"

        /**
         * Without CLEAR_TOP, Android may only bring back a screen open for the same call, still
         * with the recipient asked for before: it ignores the extras when it compares the two.
         */
        const val OPEN_FLAGS = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP

        /** [call] is how the recording is shown: its name and when it was saved. */
        fun intent(context: Context, recording: Uri, call: String, target: CallRecordingTarget): Intent =
            Intent(context, CallTranscriptActivity::class.java)
                .setData(recording)
                .addFlags(OPEN_FLAGS)
                .putExtra(EXTRA_CALL, call)
                .putExtra(EXTRA_VIA, target.via.apiName)
                .putExtra(EXTRA_ADDRESS, target.address)
    }
}
