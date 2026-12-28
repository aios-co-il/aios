package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Test

class ChatFilesTest {

    @Test
    fun `frames spread inside the video, skipping its ends`() {
        assertEquals(listOf(2_000_000L, 4_000_000L), ChatFiles.frameTimesUs(6_000, 2))
        assertEquals(listOf(0L), ChatFiles.frameTimesUs(0, 3))
        assertEquals(emptyList<Long>(), ChatFiles.frameTimesUs(6_000, 0))
    }

    @Test
    fun `a page is named after its file`() {
        assertEquals("report-2.jpg", ChatFiles.pageName("report.pdf", 1))
    }
}
