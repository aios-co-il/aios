package co.il.aios.carmen

import android.content.Intent
import android.util.Log
import androidx.core.content.FileProvider
import java.io.File
import java.util.UUID
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import kotlin.concurrent.thread

/**
 * The menu of one recording on the recordings screen: listen to its file or share it, rename it,
 * assign it to a client or a lead of the app's organization ([RecordingTargetPicker]), or delete it. [onChanged] runs
 * after the server stored a change.
 */
class RecordingMenu(
    private val activity: AppCompatActivity,
    private val account: AiosAccount,
    private val onChanged: () -> Unit,
) {

    fun open(recording: AppRecording) {
        val actions = buildList<Pair<Int, () -> Unit>> {
            recording.filePaths.firstOrNull()?.let { path ->
                add(R.string.recording_listen to { openFile(recording, path, share = false) })
                add(R.string.recording_share_file to { openFile(recording, path, share = true) })
            }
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

    /**
     * Copies the file from the server into the app's cache and hands it to the phone: a player
     * to listen, or the share sheet (WhatsApp, Drive, mail). Read through [FileProvider], so the
     * other app sees only this file.
     */
    private fun openFile(recording: AppRecording, path: String, share: Boolean) {
        Toast.makeText(activity, R.string.recording_file_loading, Toast.LENGTH_SHORT).show()
        val name = path.substringAfterLast('/')
        val folder = File(activity.cacheDir, SHARED_FOLDER)
        // A fresh copy each time under a new name: no earlier file, user or partial download is reused.
        val file = File(folder, "${UUID.randomUUID()}.${name.substringAfterLast('.', "bin")}")
        thread(name = "carmen-recording-file") {
            val loaded = runCatching {
                dropOldFiles(folder)
                val owner = account.session()
                account.downloadRecording(path, file)
                // Signed out, or someone else signed in, while it downloaded: no app gets the file.
                val now = account.session()
                check(now.userId == owner.userId && now.tenantId == owner.tenantId) { "Session changed during download" }
            }.onFailure { file.delete() }
            activity.runOnUiThread {
                if (activity.isFinishing || activity.isDestroyed) return@runOnUiThread
                loaded.onSuccess {
                    val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.files", file)
                    val type = RecordingList.contentType(null, name) ?: "audio/*"
                    val intent = if (share) {
                        Intent.createChooser(
                            Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, uri)
                                .putExtra(Intent.EXTRA_SUBJECT, recording.topic)
                                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),
                            recording.topic,
                        )
                    } else {
                        Intent(Intent.ACTION_VIEW).setDataAndType(uri, type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    runCatching { activity.startActivity(intent) }.onFailure {
                        Toast.makeText(activity, R.string.recording_no_player, Toast.LENGTH_LONG).show()
                    }
                }.onFailure {
                    Log.w(TAG, "Reading the recording's file failed", it)
                    Toast.makeText(activity, R.string.recording_file_failed, Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    /** Removes copies handed out earlier, keeping the last minutes' so an open player still reads its own. */
    private fun dropOldFiles(folder: File) {
        val before = System.currentTimeMillis() - KEEP_SHARED_MS
        folder.listFiles()?.filter { it.lastModified() < before }?.forEach { it.delete() }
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

    internal companion object {
        private const val TAG = "RecordingMenu"
        // Under cacheDir, the only folder res/xml/shared_files.xml lets other apps read.
        const val SHARED_FOLDER = "shared-recordings"
        private const val KEEP_SHARED_MS = 10 * 60_000L
    }
}
