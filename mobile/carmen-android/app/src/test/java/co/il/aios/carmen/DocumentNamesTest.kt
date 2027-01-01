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
