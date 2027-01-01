package co.il.aios.carmen

import android.Manifest
import android.content.ContentUris
import android.content.Context
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.provider.MediaStore.MediaColumns
import android.text.format.Formatter
import java.io.IOException

/**
 * Photos or videos saved more than once with the very same content. The extra copies go to the
 * phone's trash, where Android keeps them for 30 days, and Android itself asks the user first.
 */
class MediaTidy(private val context: Context, private val library: Library) : TidyJob {
    /** One of the phone's media lists. */
    enum class Library(val uri: Uri, val permission: String) {
        PHOTOS(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, "android.permission.READ_MEDIA_IMAGES"),
        VIDEOS(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, "android.permission.READ_MEDIA_VIDEO"),
    }

    private val resolver = context.contentResolver
    private val prefs = context.getSharedPreferences("media_tidy", Context.MODE_PRIVATE)
    private var found: List<FileCopies> = emptyList()

    override val permissions: List<String> = listOf(
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) library.permission else Manifest.permission.READ_EXTERNAL_STORAGE,
    )

    override fun scan(progress: (Int, Int) -> Unit, stopped: () -> Boolean): List<TidyGroup> {
        found = FileDuplicates.find(files(), { resolver.openInputStream(uri(it.id)) }, progress, stopped)
        return found.map { copies ->
            TidyGroup(
                title = copies.keep.name,
                details = context.getString(
                    R.string.tidy_media_details,
                    copies.keep.folder,
                    copies.extra.joinToString(", ") { it.folder },
                    Formatter.formatShortFileSize(context, copies.extra.sumOf { it.size }),
                ),
                sure = true,
                picture = uri(copies.keep.id),
            )
        }
    }

    override fun apply(picked: List<Int>): TidyOutcome {
        // Something else may have changed the files since the search: a copy goes only while its original is there.
        val here = files().associateBy { it.id }
        val extra = picked.map { found[it] }.filter { here[it.keep.id] == it.keep }
            .flatMap { copies -> copies.extra.filter { here[it.id] == it } }
        // Android's dialog takes a limited number of files; the next search finds the rest.
        val now = extra.take(MAX_FILES)
        if (now.isEmpty()) return TidyOutcome.Done(context.getString(R.string.tidy_media_changed))
        val request = MediaStore.createTrashRequest(resolver, now.map { uri(it.id) }, true)
        return TidyOutcome.AskSystem(request.intentSender) {
            prefs.edit().putString(library.name, now.joinToString(",") { it.id.toString() }).apply()
            val freed = Formatter.formatShortFileSize(context, now.sumOf { it.size })
            val moved = context.resources.getQuantityString(R.plurals.tidy_media_done, now.size, now.size, freed)
            if (now.size < extra.size) "$moved ${context.getString(R.string.tidy_media_more, extra.size - now.size)}" else moved
        }
    }

    override fun canUndo(): Boolean = prefs.contains(library.name)

    override fun undo(): TidyOutcome {
        val ids = prefs.getString(library.name, null).orEmpty().split(',').mapNotNull { it.toLongOrNull() }
        val request = MediaStore.createTrashRequest(resolver, ids.map(::uri), false)
        return TidyOutcome.AskSystem(request.intentSender) {
            prefs.edit().remove(library.name).apply()
            context.getString(R.string.tidy_media_undone)
        }
    }

    private fun uri(id: Long): Uri = ContentUris.withAppendedId(library.uri, id)

    /** What is on the phone now, without what is already in the trash. */
    private fun files(): List<StoredFile> {
        val columns = arrayOf(
            MediaColumns._ID,
            MediaColumns.DISPLAY_NAME,
            MediaColumns.RELATIVE_PATH,
            MediaColumns.SIZE,
            MediaColumns.DATE_ADDED,
            MediaColumns.IS_FAVORITE,
        )
        val rows = resolver.query(library.uri, columns, null, null, null) ?: throw IOException("The phone's media list did not answer")
        return rows.use { row ->
            buildList {
                while (row.moveToNext()) {
                    add(
                        StoredFile(
                            row.getLong(0), row.getString(1).orEmpty(), row.getString(2).orEmpty(),
                            row.getLong(3), row.getLong(4), row.getInt(5) == 1,
                        ),
                    )
                }
            }
        }
    }

    private companion object {
        const val MAX_FILES = 500
    }
}
