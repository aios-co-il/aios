package co.il.aios.carmen

import java.io.InputStream
import java.security.MessageDigest

/** A file on the phone: [folder] as Android lists it ("DCIM/Camera/"), [addedAt] in seconds. */
data class StoredFile(
    val id: Long,
    val name: String,
    val folder: String,
    val size: Long,
    val addedAt: Long,
    val favorite: Boolean = false,
)

/** Files with the very same content: the one that stays, and the extra copies. */
data class FileCopies(val keep: StoredFile, val extra: List<StoredFile>)

/** Finds files whose content is identical, byte for byte; files that only look alike are left alone. */
object FileDuplicates {
    /** Enough to tell most files of one size apart without reading them whole. */
    private const val START_BYTES = 64 * 1024
    private const val BUFFER_BYTES = 256 * 1024

    /**
     * Compares the files of each size by their start, and the ones still equal by all of their
     * content. A file that can't be [open]ed is no one's copy. [progress] gets done and total.
     */
    fun find(
        files: List<StoredFile>,
        open: (StoredFile) -> InputStream?,
        progress: (Int, Int) -> Unit,
        stopped: () -> Boolean,
    ): List<FileCopies> {
        val sameSize = files.filter { it.size > 0 }.groupBy { it.size }.values.filter { it.size > 1 }
        val total = sameSize.sumOf { it.size }
        var done = 0
        return sameSize.flatMap { group ->
            val equal = split(group, stopped) { file -> open(file)?.use { digest(it, START_BYTES.toLong()) } }
                .flatMap { start -> split(start, stopped) { file -> open(file)?.use { digest(it, Long.MAX_VALUE) } } }
            done += group.size
            progress(done, total)
            equal.map(::copies)
        }.sortedByDescending { found -> found.extra.sumOf { it.size } }
    }

    /** The files of [group] that share a [fingerprint] with another one. */
    private fun split(group: List<StoredFile>, stopped: () -> Boolean, fingerprint: (StoredFile) -> String?): List<List<StoredFile>> {
        val prints = HashMap<String, MutableList<StoredFile>>()
        for (file in group) {
            if (stopped()) return emptyList()
            val print = runCatching { fingerprint(file) }.getOrNull() ?: continue
            prints.getOrPut(print) { mutableListOf() } += file
        }
        return prints.values.filter { it.size > 1 }
    }

    /** What stays: a favorite, else the camera's own file, else the oldest. */
    private fun copies(equal: List<StoredFile>): FileCopies {
        val order = equal.sortedWith(
            compareByDescending<StoredFile> { it.favorite }
                .thenByDescending { it.folder.startsWith("DCIM/Camera") }
                .thenBy { it.addedAt }
                .thenBy { it.id },
        )
        return FileCopies(order.first(), order.drop(1))
    }

    private fun digest(input: InputStream, limit: Long): String {
        val sha = MessageDigest.getInstance("SHA-256")
        val buffer = ByteArray(BUFFER_BYTES)
        var left = limit
        while (left > 0) {
            val read = input.read(buffer, 0, minOf(left, buffer.size.toLong()).toInt())
            if (read < 0) break
            sha.update(buffer, 0, read)
            left -= read
        }
        return sha.digest().joinToString("") { "%02x".format(it) }
    }
}
