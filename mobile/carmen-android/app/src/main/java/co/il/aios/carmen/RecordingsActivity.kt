package co.il.aios.carmen

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlin.concurrent.thread

/**
 * The recordings tab: uploads a recording from the phone, or one shared from another app
 * ([ShareRecordingActivity]), to the app's organization and shows its transcript. It lists the
 * user's own uploads from the app, each with its menu ([RecordingMenu]); the organization's
 * meetings stay on the website.
 */
class RecordingsActivity : AppCompatActivity() {

    private val handler = Handler(Looper.getMainLooper())
    private lateinit var account: AiosAccount
    private lateinit var list: LinearLayout
    private lateinit var note: TextView
    private lateinit var organizationPicker: OrganizationPicker
    private lateinit var menu: RecordingMenu
    private var recordings: List<AppRecording> = emptyList()
    private var loaded = false
    private var loading = 0
    private val poll = Runnable { load() }
    private lateinit var meetingButton: MeetingRecordButton

    private val pick = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) prepare(uri)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_recordings)
        keepClearOfSystemBars()
        bindTabs(AppTab.RECORDINGS)
        backToChat()
        account = AiosAccount(applicationContext)
        menu = RecordingMenu(this, account, onChanged = ::load)
        list = findViewById(R.id.recordings_list)
        note = findViewById(R.id.recordings_note)
        organizationPicker = OrganizationPicker(
            this,
            findViewById(R.id.recordings_organization_button),
            onLookChanged = ::reload,
            nameOnly = true,
        )
        findViewById<Button>(R.id.recordings_upload).setOnClickListener { pick.launch(arrayOf("audio/*", "video/*")) }
        meetingButton = MeetingRecordButton(this, findViewById(R.id.recordings_record_meeting), ::confirm)
        RecordingUploads.clearLeftovers(this)
        // A restored screen already asked about the file it was opened with.
        if (savedInstanceState == null) takeShared(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        takeShared(intent)
    }

    override fun onResume() {
        super.onResume()
        organizationPicker.render()
        RecordingUploads.onChanged = { finished -> if (finished) load() else show() }
        meetingButton.resume()
        show()
        load()
    }

    override fun onPause() {
        RecordingUploads.onChanged = null
        meetingButton.pause()
        handler.removeCallbacks(poll)
        super.onPause()
    }

    /** A file handed over by [ShareRecordingActivity]; opening the tab brings none. */
    private fun takeShared(intent: Intent) {
        intent.data?.let(::prepare)
    }

    /** Copies the file off the main thread, then asks for its name before anything is sent. */
    private fun prepare(uri: Uri) {
        Toast.makeText(this, R.string.recordings_preparing, Toast.LENGTH_SHORT).show()
        thread(name = "carmen-recording-copy") {
            val copied = runCatching { RecordingUploads.copy(applicationContext, uri) }
            runOnUiThread {
                if (isFinishing || isDestroyed) {
                    copied.onSuccess { it.file.delete() }
                    return@runOnUiThread
                }
                copied.onSuccess(::confirm).onFailure {
                    Log.w(TAG, "Reading the picked recording failed", it)
                    Toast.makeText(this, refusalText(it), Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun refusalText(error: Throwable): Int = when ((error as? PickRefused)?.reason) {
        PickRefusal.NOT_A_RECORDING -> R.string.recordings_not_a_recording
        PickRefusal.TOO_LARGE -> R.string.recordings_too_large
        PickRefusal.UNREADABLE, null -> R.string.recordings_unreadable
    }

    private fun confirm(recording: PickedRecording) {
        val topic = EditText(this).apply {
            setHint(R.string.recordings_topic_hint)
            maxLines = 1
            isSingleLine = true
        }
        val framed = FrameLayout(this).apply {
            setPadding(dp(20), dp(8), dp(20), 0)
            addView(topic)
        }
        var sent = false
        AlertDialog.Builder(this)
            .setTitle(R.string.recordings_upload)
            .setMessage(getString(R.string.recordings_confirm, recording.name, account.organization?.name.orEmpty()))
            .setView(framed)
            .setPositiveButton(R.string.recordings_send) { _, _ ->
                sent = true
                RecordingUploads.start(applicationContext, recording, topic.text.toString())
            }
            .setNegativeButton(R.string.recordings_cancel, null)
            .setOnDismissListener { if (!sent) recording.file.delete() }
            .show()
    }

    /** Another organization has its own recordings: clear these before reading its own. */
    private fun reload() {
        recordings = emptyList()
        loaded = false
        show()
        load()
    }

    /** Reads the list, again every few seconds while a transcript is on its way; an older read is dropped. */
    private fun load() {
        handler.removeCallbacks(poll)
        val read = ++loading
        thread(name = "carmen-recordings") {
            val rows = runCatching { account.recordings() }
            runOnUiThread {
                if (isDestroyed || read != loading) return@runOnUiThread
                rows.onSuccess {
                    recordings = it
                    loaded = true
                    show()
                }.onFailure {
                    Log.w(TAG, "Loading the recordings failed", it)
                    if (!loaded) showNote(R.string.recordings_load_failed)
                }
                val waiting = recordings.any { it.state == AppRecording.State.TRANSCRIBING }
                if (waiting && RecordingUploads.onChanged != null) handler.postDelayed(poll, POLL_MS)
            }
        }
    }

    private fun show() {
        val uploads = RecordingUploads.of(account.choiceOwner)
        list.removeAllViews()
        uploads.forEach { list.addView(uploadRow(it), rowParams()) }
        recordings.forEach { list.addView(recordingRow(it), rowParams()) }
        when {
            list.childCount > 0 -> note.visibility = View.GONE
            loaded -> showNote(R.string.recordings_none)
            else -> showNote(R.string.recordings_loading)
        }
    }

    private fun uploadRow(upload: RecordingUpload): View {
        val status = if (upload.failed) getString(R.string.recordings_upload_failed)
        else getString(R.string.recordings_uploading, upload.percent)
        return row(upload.topic.ifBlank { upload.recording.name }, status, alert = upload.failed).apply {
            if (upload.failed) setOnClickListener { askRetry(upload) }
        }
    }

    private fun askRetry(upload: RecordingUpload) {
        AlertDialog.Builder(this)
            .setMessage(R.string.recordings_upload_failed_ask)
            .setPositiveButton(R.string.recordings_retry) { _, _ -> RecordingUploads.retry(applicationContext, upload) }
            .setNegativeButton(R.string.recordings_drop) { _, _ -> RecordingUploads.drop(upload) }
            .show()
    }

    private fun recordingRow(recording: AppRecording): View {
        val state = getString(
            when (recording.state) {
                AppRecording.State.TRANSCRIBING -> R.string.recordings_transcribing
                AppRecording.State.READY -> R.string.recordings_ready
                AppRecording.State.FAILED -> R.string.recordings_failed
            },
        )
        val date = DATE.format(recording.createdAt.atZone(ZoneId.systemDefault()))
        val details = listOfNotNull(state, date, recording.assignment?.let(::assignmentText)).joinToString(" · ")
        return row(recording.topic, details, alert = recording.state == AppRecording.State.FAILED).apply {
            addView(menuButton(recording))
            when (recording.state) {
                AppRecording.State.TRANSCRIBING -> Unit
                AppRecording.State.READY -> setOnClickListener { openTranscript(recording) }
                AppRecording.State.FAILED -> setOnClickListener { transcribeAgain(recording) }
            }
        }
    }

    private fun assignmentText(assignment: RecordingAssignment): String {
        val kind = getString(
            when (assignment.kind) {
                TargetKind.CLIENT -> R.string.recording_client
                TargetKind.LEAD -> R.string.recording_lead
            },
        )
        return if (assignment.name == null) kind else "$kind: ${assignment.name}"
    }

    /** A card with [title] over [details]; what a caller adds comes at its end. */
    private fun row(title: String, details: String, alert: Boolean): LinearLayout = LinearLayout(this).apply {
        gravity = Gravity.CENTER_VERTICAL
        setBackgroundResource(R.drawable.group_card)
        setPadding(dp(12), dp(12), dp(12), dp(12))
        val texts = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            addView(TextView(context).apply {
                text = title
                textSize = 15f
                setTextColor(getColor(R.color.carmen_text))
            })
            addView(TextView(context).apply {
                text = details
                textSize = 13f
                setTextColor(getColor(if (alert) R.color.carmen_alert else R.color.carmen_muted))
            })
        }
        addView(texts, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
    }

    private fun menuButton(recording: AppRecording): View = TextView(this).apply {
        text = "⋮"
        textSize = 22f
        gravity = Gravity.CENTER
        contentDescription = getString(R.string.recording_menu)
        setTextColor(getColor(R.color.carmen_muted))
        layoutParams = LinearLayout.LayoutParams(dp(48), dp(48))
        setOnClickListener { menu.open(recording) }
    }

    private fun transcribeAgain(recording: AppRecording) {
        Toast.makeText(this, R.string.recordings_retrying, Toast.LENGTH_SHORT).show()
        thread(name = "carmen-recording-retry") {
            val started = runCatching { account.startTranscription(recording.id) }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                started.onSuccess { load() }.onFailure {
                    Log.w(TAG, "Restarting the transcription failed", it)
                    Toast.makeText(this, R.string.recordings_retry_failed, Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun openTranscript(recording: AppRecording) {
        thread(name = "carmen-recording-transcript") {
            val read = runCatching { account.recordingTranscript(recording.id) }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                read.onSuccess { showTranscript(recording.topic, it) }.onFailure {
                    Log.w(TAG, "Reading the transcript failed", it)
                    Toast.makeText(this, R.string.recordings_transcript_failed, Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun showTranscript(topic: String, transcript: String) {
        val text = TextView(this).apply {
            text = transcript
            textSize = 15f
            setPadding(dp(20), dp(12), dp(20), dp(12))
            setTextIsSelectable(true)
        }
        AlertDialog.Builder(this)
            .setTitle(topic)
            .setView(ScrollView(this).apply { addView(text) })
            .setPositiveButton(R.string.recordings_copy) { _, _ ->
                getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText(topic, transcript))
                Toast.makeText(this, R.string.recordings_copied, Toast.LENGTH_SHORT).show()
            }
            .setNeutralButton(R.string.recordings_share) { _, _ -> share(topic, transcript) }
            .setNegativeButton(R.string.close, null)
            .show()
    }

    private fun share(topic: String, transcript: String) {
        val send = Intent(Intent.ACTION_SEND)
            .setType("text/plain")
            .putExtra(Intent.EXTRA_SUBJECT, topic)
            .putExtra(Intent.EXTRA_TEXT, transcript)
        startActivity(Intent.createChooser(send, getString(R.string.recordings_share)))
    }

    private fun showNote(text: Int) {
        note.setText(text)
        note.visibility = View.VISIBLE
    }

    private fun rowParams() = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT,
    ).apply { bottomMargin = dp(8) }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private companion object {
        const val TAG = "RecordingsActivity"
        const val POLL_MS = 5_000L
        val DATE: DateTimeFormatter = DateTimeFormatter.ofPattern("d/M HH:mm")
    }
}
