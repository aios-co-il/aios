package co.il.aios.carmen

import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.provider.OpenableColumns
import android.util.Log
import java.io.File
import java.io.IOException
import java.util.UUID
import kotlin.concurrent.thread

/** A recording copied from another app into the app's cache, ready to upload. */
class PickedRecording(val file: File, val name: String, val contentType: String)

/** Why a picked file cannot be uploaded. */
enum class PickRefusal { NOT_A_RECORDING, TOO_LARGE, UNREADABLE }

class PickRefused(val reason: PickRefusal, cause: Throwable? = null) : IOException(reason.name, cause)

/** One recording on its way to [tenantId]. [owner] is whose it is ([AiosAccount.choiceOwner]). */
class RecordingUpload(val recording: PickedRecording, val topic: String, val owner: String, val tenantId: String) {
    var percent = 0
        internal set
    var failed = false
        internal set

    /** Where the file is stored once uploaded, so a retry continues from there. */
    @Volatile
    internal var storedPath: String? = null
}

/**
 * Uploads that go on while the user moves between the app's screens: the file, then its row,
 * then its transcription. A failed one stays listed until it is retried or dropped. Nothing
 * survives the app's process; the copies it leaves in the cache are deleted by [clearLeftovers].
 * Main thread only, except [copy].
 */
object RecordingUploads {
    private const val TAG = "RecordingUploads"
    private const val FOLDER = "recordings"
    private val main = Handler(Looper.getMainLooper())
    private val uploads = mutableListOf<RecordingUpload>()

    /** The screen's redraw; [Boolean] is true when an upload ended and the server has a new recording. */
    var onChanged: ((finished: Boolean) -> Unit)? = null

    /** The uploads of [owner], in the order they started. */
    fun of(owner: String?): List<RecordingUpload> = uploads.filter { it.owner == owner }

    /**
     * Blocking. Copies [uri] into the cache: another app's permission to read it can end before
     * the upload does. Throws [PickRefused] for a file that cannot be transcribed.
     */
    fun copy(context: Context, uri: Uri): PickedRecording {
        val file = File(File(context.cacheDir, FOLDER).apply { mkdirs() }, UUID.randomUUID().toString())
        try {
            val name = displayName(context, uri)
            val type = RecordingList.contentType(context.contentResolver.getType(uri), name)
                ?: throw PickRefused(PickRefusal.NOT_A_RECORDING)
            val input = context.contentResolver.openInputStream(uri) ?: throw IOException("No content at the picked address")
            input.use { source ->
                file.outputStream().use { target -> RecordingList.copyUpTo(RecordingList.MAX_BYTES, source, target) }
            }
            if (file.length() == 0L) throw IOException("The picked file is empty")
            return PickedRecording(file, name, type)
        } catch (error: Exception) {
            file.delete()
            // The other app's provider can throw anything, SecurityException included.
            throw error as? PickRefused ?: PickRefused(PickRefusal.UNREADABLE, error)
        }
    }

    fun start(context: Context, recording: PickedRecording, topic: String) {
        val account = AiosAccount(context)
        val owner = account.choiceOwner
        val tenantId = account.organization?.id
        if (owner == null || tenantId == null) {
            recording.file.delete()
            return
        }
        val upload = RecordingUpload(recording, topic, owner, tenantId)
        uploads.add(upload)
        run(account, upload)
    }

    fun retry(context: Context, upload: RecordingUpload) {
        if (upload in uploads && upload.failed) run(AiosAccount(context), upload)
    }

    fun drop(upload: RecordingUpload) {
        if (!upload.failed || !uploads.remove(upload)) return
        upload.recording.file.delete()
        onChanged?.invoke(false)
    }

    /** Deletes copies an earlier process left behind; does nothing while an upload is listed. */
    fun clearLeftovers(context: Context) {
        if (uploads.isEmpty()) File(context.cacheDir, FOLDER).deleteRecursively()
    }

    private fun run(account: AiosAccount, upload: RecordingUpload) {
        upload.failed = false
        onChanged?.invoke(false)
        thread(name = "carmen-recording-upload") {
            val sent = runCatching { send(account, upload) }
            main.post {
                sent.onSuccess {
                    uploads.remove(upload)
                    upload.recording.file.delete()
                }.onFailure {
                    Log.w(TAG, "Uploading a recording failed", it)
                    upload.failed = true
                }
                onChanged?.invoke(sent.isSuccess)
            }
        }
    }

    private fun send(account: AiosAccount, upload: RecordingUpload) {
        val path = upload.storedPath ?: account.uploadRecording(upload.tenantId, upload.recording) { percent ->
            main.post {
                upload.percent = percent
                onChanged?.invoke(false)
            }
        }.also { upload.storedPath = it }
        val id = account.createRecording(upload.tenantId, path, upload.topic)
        // The recording is saved: a transcription that did not start is retried from its row.
        runCatching { account.startTranscription(id) }
            .onFailure { Log.w(TAG, "Starting the transcription failed", it) }
    }

    private fun displayName(context: Context, uri: Uri): String =
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) cursor.getString(0) else null
        }?.ifBlank { null } ?: uri.lastPathSegment.orEmpty()
}
