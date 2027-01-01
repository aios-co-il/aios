package co.il.aios.carmen

import android.content.Context
import android.provider.MediaStore
import android.provider.MediaStore.MediaColumns
import android.text.format.Formatter
import java.io.IOException
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit

/**
 * Old recordings that the phone's own dialer made of calls, oldest first. Each one is the only
 * copy, so none comes ticked; the approved ones go to the phone's trash.
 */
class RecordingTidy(private val context: Context) : TidyJob {
    private val trash = MediaTrash(context, MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, "CALL_RECORDINGS")
    private var found: List<StoredFile> = emptyList()

    override val permissions: List<String> = listOf(ShareCallRecording.AUDIO_PERMISSION)

    override fun scan(progress: (Int, Int) -> Unit, stopped: () -> Boolean): List<TidyGroup> {
        found = CallRecordings.old(audioFiles(), now = System.currentTimeMillis() / 1000)
        val date = SimpleDateFormat("d.M.yyyy", Locale.US)
        return found.map {
            TidyGroup(
                title = it.name,
                details = "${date.format(Date(TimeUnit.SECONDS.toMillis(it.addedAt)))} · \u2068${Formatter.formatShortFileSize(context, it.size)}\u2069",
                sure = false,
            )
        }
    }

    override fun apply(picked: List<Int>): TidyOutcome {
        val here = audioFiles().associateBy { it.id }
        return trash.move(picked.map { found[it] }.filter { here[it.id] == it }, R.plurals.tidy_recordings_done)
    }

    override fun canUndo(): Boolean = trash.canUndo()

    override fun undo(): TidyOutcome = trash.undo()

    /** What is on the phone now, without what is already in the trash. */
    private fun audioFiles(): List<StoredFile> {
        val columns = arrayOf(
            MediaColumns._ID,
            MediaColumns.DISPLAY_NAME,
            MediaColumns.RELATIVE_PATH,
            MediaColumns.SIZE,
            MediaColumns.DATE_ADDED,
        )
        val rows = context.contentResolver.query(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, columns, null, null, null)
            ?: throw IOException("The phone's sound list did not answer")
        return rows.use { row ->
            buildList {
                while (row.moveToNext()) {
                    add(StoredFile(row.getLong(0), row.getString(1).orEmpty(), row.getString(2).orEmpty(), row.getLong(3), row.getLong(4)))
                }
            }
        }
    }
}
