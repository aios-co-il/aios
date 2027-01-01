package co.il.aios.carmen

import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Environment
import android.provider.MediaStore
import android.provider.MediaStore.MediaColumns
import android.provider.Settings
import java.io.IOException
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * The documents on the phone: PDF, Office, text, archives. Android shows an app other apps'
 * documents only with "all files access", a switch that the user turns on in the settings.
 */
class PhoneDocuments(private val context: Context) {

    fun uri(id: Long): Uri = ContentUris.withAppendedId(FILES, id)

    /** What is on the phone now, without what is already in the trash. */
    fun all(): List<StoredFile> {
        val columns = arrayOf(
            MediaColumns._ID,
            MediaColumns.DISPLAY_NAME,
            MediaColumns.RELATIVE_PATH,
            MediaColumns.SIZE,
            MediaColumns.DATE_ADDED,
        )
        val rows = context.contentResolver.query(FILES, columns, null, null, null) ?: throw IOException("The phone's file list did not answer")
        return rows.use { row ->
            buildList {
                while (row.moveToNext()) {
                    val name = row.getString(1).orEmpty()
                    if (DocumentNames.isDocument(name)) {
                        add(StoredFile(row.getLong(0), name, row.getString(2).orEmpty(), row.getLong(3), row.getLong(4)))
                    }
                }
            }
        }
    }

    companion object {
        private val FILES: Uri = MediaStore.Files.getContentUri(MediaStore.VOLUME_EXTERNAL)

        fun allowed(): Boolean = Environment.isExternalStorageManager()

        /** The settings screen with this app's "all files access" switch. */
        fun accessScreen(context: Context): Intent =
            Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.fromParts("package", context.packageName, null))
    }
}

/** Tells documents from other files by their name, and finds the ones the user meant. */
object DocumentNames {
    /** Only what people save and read. Files that apps keep for themselves stay out of every list. */
    private val EXTENSIONS = setOf(
        "pdf", "doc", "docx", "xls", "xlsx", "csv", "ppt", "pptx", "odt", "ods", "odp", "rtf", "txt", "epub", "zip", "rar", "7z",
    )

    fun isDocument(name: String): Boolean = !name.startsWith(".") && name.substringAfterLast('.', "").lowercase() in EXTENSIONS

    /**
     * The files that fit [asked] best, newest first: its exact [path], the same words as its
     * folder and name, as its name, every word in the name, and last in the folder and name
     * together. Names count with or without their ending. Nothing asked means the newest file.
     */
    fun matching(files: List<StoredFile>, asked: String): List<StoredFile> {
        val newest = files.sortedByDescending { it.addedAt }
        val wanted = words(asked)
        if (wanted.isEmpty()) return newest.take(1)
        val rules = listOf<(StoredFile) -> Boolean>(
            { path(it).equals(asked.trim(), ignoreCase = true) },
            // A file outside any folder has only its name here, which may fit others too.
            { it.folder.isNotEmpty() && isCalled(path(it), wanted) },
            { isCalled(it.name, wanted) },
            { holds(it.name, wanted) },
            { holds(path(it), wanted) },
        )
        return rules.firstNotNullOfOrNull { rule -> newest.filter(rule).ifEmpty { null } }.orEmpty()
    }

    /** The folder and the name ("Download/a.pdf", or "/a.pdf" outside any folder), which no two files share. */
    fun path(file: StoredFile): String = file.folder.ifEmpty { "/" } + file.name

    /** How the assistant hears of a file: asked for by this path, [matching] finds it alone. */
    fun spoken(file: StoredFile): String =
        "\"${path(file)}\" (${SimpleDateFormat("d.M.yyyy", Locale.US).format(Date(file.addedAt * 1000))})"

    private fun isCalled(name: String, wanted: List<String>) = words(name) == wanted || words(name.substringBeforeLast('.')) == wanted

    private fun holds(text: String, wanted: List<String>) = plain(text).let { here -> wanted.all { it in here } }

    private fun plain(text: String): String = text.lowercase().map { if (it.isLetterOrDigit()) it else ' ' }.joinToString("")

    private fun words(text: String): List<String> = plain(text).split(' ').filter { it.isNotEmpty() }
}
