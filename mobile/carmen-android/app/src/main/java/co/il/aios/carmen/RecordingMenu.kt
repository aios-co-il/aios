package co.il.aios.carmen

import android.util.Log
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import kotlin.concurrent.thread

/**
 * The menu of one recording on the recordings screen: rename it, assign it to a client or a
 * lead of the app's organization ([RecordingTargetPicker]), or delete it. [onChanged] runs
 * after the server stored a change.
 */
class RecordingMenu(
    private val activity: AppCompatActivity,
    private val account: AiosAccount,
    private val onChanged: () -> Unit,
) {

    fun open(recording: AppRecording) {
        val actions = buildList<Pair<Int, () -> Unit>> {
            add(R.string.recording_rename to { rename(recording) })
            // The server files a new recording by itself as its transcription ends, and would replace an earlier pick.
            if (recording.state != AppRecording.State.TRANSCRIBING) {
                add(R.string.recording_assign_client to { pick(recording, TargetKind.CLIENT) })
                add(R.string.recording_assign_lead to { pick(recording, TargetKind.LEAD) })
            }
            if (recording.assignment != null) {
                add(R.string.recording_unassign to { assign(recording, null) })
            }
            add(R.string.recording_delete to { askDelete(recording) })
        }
        AlertDialog.Builder(activity)
            .setTitle(recording.topic)
            .setItems(actions.map { activity.getString(it.first) }.toTypedArray()) { _, which -> actions[which].second() }
            .show()
    }

    private fun rename(recording: AppRecording) {
        val topic = EditText(activity).apply {
            setText(recording.topic)
            setSelection(text.length)
            isSingleLine = true
        }
        val padding = (20 * activity.resources.displayMetrics.density).toInt()
        val framed = FrameLayout(activity).apply {
            setPadding(padding, padding / 2, padding, 0)
            addView(topic)
        }
        AlertDialog.Builder(activity)
            .setTitle(R.string.recording_rename)
            .setView(framed)
            .setPositiveButton(R.string.recording_save) { _, _ ->
                val name = topic.text.toString().trim()
                if (name.isNotEmpty() && name != recording.topic) {
                    send(R.string.recording_renamed) { account.renameRecording(recording.id, name) }
                }
            }
            .setNegativeButton(R.string.recordings_cancel, null)
            .show()
    }

    private fun pick(recording: AppRecording, kind: TargetKind) {
        RecordingTargetPicker(activity, account, kind) { assign(recording, it) }.show()
    }

    private fun assign(recording: AppRecording, target: RecordingTarget?) {
        val done = if (target == null) R.string.recording_unassigned else R.string.recording_assigned
        send(done) { account.assignRecording(recording.id, target) }
    }

    private fun askDelete(recording: AppRecording) {
        AlertDialog.Builder(activity)
            .setTitle(R.string.recording_delete_ask)
            .setMessage(activity.getString(R.string.recording_delete_details, recording.topic))
            .setPositiveButton(R.string.recording_delete_confirm) { _, _ ->
                send(R.string.recording_deleted) { account.deleteRecording(recording) }
            }
            .setNegativeButton(R.string.recordings_cancel, null)
            .show()
    }

    /** Runs [request] off the main thread, then says how it ended; a failed one changes nothing on screen. */
    private fun send(done: Int, request: () -> Unit) {
        thread(name = "carmen-recording-change") {
            val sent = runCatching(request)
            activity.runOnUiThread {
                if (activity.isFinishing || activity.isDestroyed) return@runOnUiThread
                sent.onSuccess {
                    Toast.makeText(activity, done, Toast.LENGTH_SHORT).show()
                    onChanged()
                }.onFailure {
                    Log.w(TAG, "Changing the recording failed", it)
                    Toast.makeText(activity, R.string.recording_change_failed, Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private companion object {
        const val TAG = "RecordingMenu"
    }
}
