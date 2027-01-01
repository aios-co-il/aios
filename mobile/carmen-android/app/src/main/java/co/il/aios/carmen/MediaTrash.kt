package co.il.aios.carmen

import android.content.ContentUris
import android.content.Context
import android.net.Uri
import android.provider.MediaStore
import android.text.format.Formatter

/**
 * Moves files of one media list ([library]) to the phone's trash, where Android keeps them for 30
 * days, and takes the last move back. Android itself asks the user each time. [key] names the list
 * whose last move is remembered.
 */
class MediaTrash(private val context: Context, private val library: Uri, private val key: String) {
    private val resolver = context.contentResolver
    private val prefs = context.getSharedPreferences("media_tidy", Context.MODE_PRIVATE)

    fun uri(id: Long): Uri = ContentUris.withAppendedId(library, id)

    /** [done] is the plurals text for what was moved, by the number of files and the room they took. */
    fun move(files: List<StoredFile>, done: Int): TidyOutcome {
        // Android's dialog takes a limited number of files; the next search finds the rest.
        val now = files.take(MAX_FILES)
        if (now.isEmpty()) return TidyOutcome.Done(context.getString(R.string.tidy_media_changed))
        val request = MediaStore.createTrashRequest(resolver, now.map { uri(it.id) }, true)
        return TidyOutcome.AskSystem(request.intentSender) {
            prefs.edit().putString(key, now.joinToString(",") { it.id.toString() }).apply()
            val size = Formatter.formatShortFileSize(context, now.sumOf { it.size })
            val moved = context.resources.getQuantityString(done, now.size, now.size, size)
            if (now.size < files.size) "$moved ${context.getString(R.string.tidy_media_more, files.size - now.size)}" else moved
        }
    }

    fun canUndo(): Boolean = prefs.contains(key)

    fun undo(): TidyOutcome {
        val ids = prefs.getString(key, null).orEmpty().split(',').mapNotNull { it.toLongOrNull() }
        val request = MediaStore.createTrashRequest(resolver, ids.map(::uri), false)
        return TidyOutcome.AskSystem(request.intentSender) {
            prefs.edit().remove(key).apply()
            context.getString(R.string.tidy_media_undone)
        }
    }

    private companion object {
        const val MAX_FILES = 500
    }
}
