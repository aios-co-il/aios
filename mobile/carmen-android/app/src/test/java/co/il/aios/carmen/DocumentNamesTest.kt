package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DocumentNamesTest {
    private val files = listOf(
        file(1, "חוזה שכירות 2025.pdf"),
        file(2, "חוזה_שכירות_2026.pdf"),
        file(3, "Invoice-104.PDF"),
        file(4, "חוזה.docx"),
    )

    private fun file(id: Long, name: String) = StoredFile(id, name, "Download/", 10, addedAt = id)

    private fun find(asked: String) = DocumentNames.matching(files, asked).map { it.id }

    @Test
    fun `every word has to be in the name, newest first`() {
        assertEquals(listOf(2L, 1L), find("חוזה שכירות"))
        assertEquals(listOf(1L), find("שכירות 2025"))
        assertEquals(listOf(3L), find("invoice 104"))
        assertEquals(emptyList<Long>(), find("חוזה ביטוח"))
    }

    @Test
    fun `the full name picks one file, with or without its ending`() {
        assertEquals(listOf(4L), find("חוזה"))
        assertEquals(listOf(4L), find("חוזה.docx"))
    }

    @Test
    fun `files of one name are told apart by their folder`() {
        val copies = listOf("Download/", "Documents/QA/", "").mapIndexed { i, folder ->
            StoredFile(i.toLong(), "contract.pdf", folder, 10, addedAt = i.toLong())
        } + StoredFile(9, "contract (1).pdf", "Download/", 10, addedAt = 9) + StoredFile(10, "contract-1.pdf", "Download/", 10, addedAt = 10)
        fun find(asked: String) = DocumentNames.matching(copies, asked).map { it.id }

        assertEquals(listOf(2L, 1L, 0L), find("contract.pdf"))
        copies.forEach { assertEquals(listOf(it.id), find(DocumentNames.path(it))) }
        assertEquals(listOf(0L), find("download contract"))
        assertEquals(listOf(1L), find("contract QA"))
    }

    @Test
    fun `a file is told with its folder`() {
        assertTrue(DocumentNames.spoken(files.first()).startsWith("\"Download/חוזה שכירות 2025.pdf\" ("))
    }

    @Test
    fun `no name means the newest file`() {
        assertEquals(listOf(4L), find(" "))
    }

    @Test
    fun `only documents count`() {
        assertTrue(DocumentNames.isDocument("a.b.PDF"))
        assertFalse(DocumentNames.isDocument("IMG_1.jpg"))
        assertFalse(DocumentNames.isDocument(".cache.txt"))
        assertFalse(DocumentNames.isDocument("pdf"))
    }
}
