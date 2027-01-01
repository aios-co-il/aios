package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.time.Duration
import java.time.Instant
import java.time.OffsetDateTime

/** One recording the user uploaded from the app, as the recordings screen shows it. */
data class AppRecording(
    val id: String,
    val topic: String,
    val createdAt: Instant,
    val state: State,
    /** The client or lead it is assigned to, or null. */
    val assignment: RecordingAssignment? = null,
    /** Its files in [RecordingList.BUCKET], removed with it. */
    val filePaths: List<String> = emptyList(),
) {
    enum class State { TRANSCRIBING, READY, FAILED }
}

/**
 * What the recordings screen sends to and reads from `carmen_app_create_recording`,
 * `carmen_app_list_recordings` and `carmen_app_recording_transcript`. The functions check
 * membership in the app's organization and reach only the user's own uploads from the app.
 */
object RecordingList {
    const val BUCKET = "recordings"

    /** The largest file the server transcribes (`MAX_INLINE_FILE_SIZE` in `transcribe-recording`). */
    const val MAX_BYTES = 150L * 1024 * 1024

    /** The server's own work writes to the row at least this often; a row quiet for longer has stopped. */
    private val QUIET_LIMIT = Duration.ofMinutes(10)
    private val EXTENSION = Regex("[a-z0-9]{1,5}")

    /** The types the picker offers and a share brings, by the extension the file is stored with. */
    private val TYPES = mapOf(
        "mp3" to "audio/mpeg",
        "m4a" to "audio/mp4",
        "aac" to "audio/aac",
        "amr" to "audio/amr",
        "wav" to "audio/wav",
        "flac" to "audio/flac",
        "ogg" to "audio/ogg",
        "opus" to "audio/ogg",
        "webm" to "video/webm",
        "mp4" to "video/mp4",
        "3gp" to "video/3gpp",
        "mov" to "video/quicktime",
    )

    /**
     * The content type to upload a file as, from what its app says ([reported]) or else its
     * name; null when it is neither audio nor video.
     */
    fun contentType(reported: String?, fileName: String): String? {
        val type = reported?.substringBefore(';')?.trim()?.lowercase()
        if (type != null && (type.startsWith("audio/") || type.startsWith("video/")) && !type.endsWith("/*")) return type
        return TYPES[extensionOf(fileName)]
    }

    /**
     * `<organization>/app/<user>/<time>.<extension>`: the only folder the functions accept
     * (`carmen_app_recordings_folder`). [prefix] opens the file's name.
     */
    fun storagePath(tenantId: String, userId: String, fileName: String, contentType: String, now: Long, prefix: String = ""): String {
        val extension = extensionOf(fileName) ?: TYPES.entries.firstOrNull { it.value == contentType }?.key ?: "m4a"
        return "$tenantId/app/$userId/$prefix$now.$extension"
    }

    /** Copies [source] to [target], refusing a file of more than [limit] bytes. */
    fun copyUpTo(limit: Long, source: InputStream, target: OutputStream) {
        val buffer = ByteArray(64 * 1024)
        var total = 0L
        while (true) {
            val read = source.read(buffer)
            if (read < 0) return
            total += read
            if (total > limit) throw PickRefused(PickRefusal.TOO_LARGE)
            target.write(buffer, 0, read)
        }
    }

    fun createBody(tenantId: String, path: String, topic: String): JSONObject = JSONObject()
        .put("p_tenant_id", tenantId)
        .put("p_file_path", path)
        .put("p_topic", topic.trim())

    fun listBody(tenantId: String): JSONObject = JSONObject().put("p_tenant_id", tenantId)

    fun transcriptBody(tenantId: String, recordingId: String): JSONObject = JSONObject()
        .put("p_tenant_id", tenantId)
        .put("p_recording_id", recordingId)

    /** A function's single JSON value (`"text"` or `null`), which is not a JSON document of its own. */
    fun parseText(reply: String): String? = JSONArray("[$reply]").let { if (it.isNull(0)) null else it.getString(0) }

    fun parseId(reply: String): String = parseText(reply) ?: throw IOException("carmen_app_create_recording returned no id")

    fun parse(rows: JSONArray, now: Instant): List<AppRecording> = (0 until rows.length()).mapNotNull { index ->
        val row = rows.optJSONObject(index) ?: return@mapNotNull null
        val created = row.instant("created_at") ?: return@mapNotNull null
        AppRecording(
            id = row.text("id") ?: return@mapNotNull null,
            topic = row.text("topic").orEmpty(),
            createdAt = created,
            state = stateOf(row, row.instant("updated_at") ?: created, now),
            assignment = RecordingTargets.assignmentOf(row),
            filePaths = row.optJSONArray("file_paths")?.let { paths -> List(paths.length(), paths::getString) }.orEmpty(),
        )
    }

    private fun stateOf(row: JSONObject, updated: Instant, now: Instant): AppRecording.State {
        if (row.optBoolean("has_transcript")) return AppRecording.State.READY
        // No status yet: the row was just added and its transcription is about to start.
        val status = row.text("transcription_status") ?: "processing"
        val quiet = Duration.between(updated, now) > QUIET_LIMIT
        return if (status == "processing" && !quiet) AppRecording.State.TRANSCRIBING else AppRecording.State.FAILED
    }

    private fun extensionOf(fileName: String): String? =
        fileName.substringAfterLast('.', "").lowercase().takeIf(EXTENSION::matches)

    private fun JSONObject.instant(key: String): Instant? =
        text(key)?.let { runCatching { OffsetDateTime.parse(it).toInstant() }.getOrNull() }
}
