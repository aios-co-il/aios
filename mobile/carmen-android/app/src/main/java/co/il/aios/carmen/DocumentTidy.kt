package co.il.aios.carmen

import android.content.ContentValues
import android.content.Context
import android.os.Bundle
import android.provider.MediaStore
import android.text.format.Formatter
import android.util.Log

/**
 * Documents saved more than once with the very same content. Android has no dialog of its own for
 * trashing documents, so the approval on [TidyActivity] is the only one. The extra copies are
 * marked as trash, which Android empties after 30 days; until then the last ones can come back.
 */
class DocumentTidy(private val context: Context) : TidyJob {
    private val documents = PhoneDocuments(context)
    private val prefs = context.getSharedPreferences("document_tidy", Context.MODE_PRIVATE)
    private var found: List<FileCopies> = emptyList()

    override val permissions: List<String> = emptyList()
    override val allFilesAccess: Boolean = true

    override fun scan(progress: (Int, Int) -> Unit, stopped: () -> Boolean): List<TidyGroup> {
        found = FileDuplicates.find(documents.all(), { context.contentResolver.openInputStream(documents.uri(it.id)) }, progress, stopped)
        return found.map { copies ->
            TidyGroup(
                title = copies.keep.name,
                details = context.getString(
                    R.string.tidy_media_details,
                    copies.keep.folder,
                    copies.extra.joinToString(", ") { it.folder + it.name },
                    Formatter.formatShortFileSize(context, copies.extra.sumOf { it.size }),
                ),
                sure = true,
            )
        }
    }

    override fun apply(picked: List<Int>): TidyOutcome {
        // Something else may have changed the files since the search: a copy goes only while its original is there.
        val here = documents.all().associateBy { it.id }
        val extra = picked.map { found[it] }.filter { here[it.keep.id] == it.keep }
            .flatMap { copies -> copies.extra.filter { here[it.id] == it } }
        if (extra.isEmpty()) return TidyOutcome.Done(context.getString(R.string.tidy_media_changed))
        val moved = extra.filter { setTrashed(it.id, true) }
        if (moved.isEmpty()) return TidyOutcome.Done(context.getString(R.string.tidy_failed))
        prefs.edit().putString(LAST, moved.joinToString(",") { it.id.toString() }).apply()
        val size = Formatter.formatShortFileSize(context, moved.sumOf { it.size })
        val done = context.resources.getQuantityString(R.plurals.tidy_media_done, moved.size, moved.size, size)
        return TidyOutcome.Done(
            if (moved.size < extra.size) "$done ${context.getString(R.string.tidy_files_left, extra.size - moved.size)}" else done,
        )
    }

    override fun canUndo(): Boolean = prefs.contains(LAST)

    override fun undo(): TidyOutcome {
        val ids = prefs.getString(LAST, null).orEmpty().split(',').mapNotNull { it.toLongOrNull() }
        val stuck = ids.filterNot { setTrashed(it, false) }
        if (stuck.isEmpty()) {
            prefs.edit().remove(LAST).apply()
            return TidyOutcome.Done(context.getString(R.string.tidy_media_undone))
        }
        // What did not come back stays listed, so that undo can be pressed again.
        prefs.edit().putString(LAST, stuck.joinToString(",")).apply()
        return TidyOutcome.Done(context.getString(R.string.tidy_files_undone_partly, ids.size - stuck.size, ids.size))
    }

    /** Whether Android moved the file into its trash, or out of it. */
    private fun setTrashed(id: Long, trashed: Boolean): Boolean = runCatching {
        val values = ContentValues().apply { put(MediaStore.MediaColumns.IS_TRASHED, if (trashed) 1 else 0) }
        val alsoTrashed = Bundle().apply { putInt(MediaStore.QUERY_ARG_MATCH_TRASHED, MediaStore.MATCH_INCLUDE) }
        context.contentResolver.update(documents.uri(id), values, alsoTrashed) == 1
    }.onFailure { Log.w(TAG, "Changing the trash state of a document failed", it) }.getOrDefault(false)

    private companion object {
        const val TAG = "DocumentTidy"
        const val LAST = "last"
    }
}
