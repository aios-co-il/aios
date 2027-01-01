package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayInputStream
import java.io.IOException

class FileDuplicatesTest {
    private val content = mutableMapOf<Long, ByteArray>()

    private fun file(id: Long, bytes: ByteArray, folder: String = "Pictures/", addedAt: Long = id, favorite: Boolean = false): StoredFile {
        content[id] = bytes
        return StoredFile(id, "IMG_$id.jpg", folder, bytes.size.toLong(), addedAt, favorite)
    }

    private fun find(vararg files: StoredFile, stopped: () -> Boolean = { false }) =
        FileDuplicates.find(files.toList(), { ByteArrayInputStream(content.getValue(it.id)) }, { _, _ -> }, stopped)

    @Test
    fun `only the very same content is a copy`() {
        val long = ByteArray(200_000) { (it % 50).toByte() }
        val changedAtTheEnd = long.copyOf().also { it[it.size - 1] = 99 }
        val found = find(file(1, long), file(2, changedAtTheEnd), file(3, long.copyOf()), file(4, byteArrayOf(1)))
        assertEquals(1, found.size)
        assertEquals(1L, found.single().keep.id)
        assertEquals(listOf(3L), found.single().extra.map { it.id })
    }

    @Test
    fun `a favorite stays, then the camera's own, then the oldest`() {
        val same = byteArrayOf(1, 2, 3)
        val old = file(1, same, folder = "WhatsApp/")
        val camera = file(2, same, folder = "DCIM/Camera/")
        assertEquals(1L, find(old, file(4, same)).single().keep.id)
        assertEquals(2L, find(old, camera).single().keep.id)
        assertEquals(3L, find(old, camera, file(3, same, favorite = true)).single().keep.id)
    }

    @Test
    fun `an unreadable or empty file is never a copy`() {
        val files = listOf(file(1, byteArrayOf(1)), file(2, byteArrayOf(1)), file(3, ByteArray(0)), file(4, ByteArray(0)))
        val found = FileDuplicates.find(files, { if (it.id == 2L) throw IOException() else ByteArrayInputStream(content.getValue(it.id)) }, { _, _ -> }, { false })
        assertTrue(found.isEmpty())
    }

    @Test
    fun `a stopped search finds nothing, and the biggest copies come first`() {
        val files = arrayOf(file(1, byteArrayOf(1)), file(2, byteArrayOf(1)), file(3, byteArrayOf(5, 5)), file(4, byteArrayOf(5, 5)))
        assertTrue(find(*files, stopped = { true }).isEmpty())
        assertEquals(listOf(3L, 1L), find(*files).map { it.keep.id })
    }
}
