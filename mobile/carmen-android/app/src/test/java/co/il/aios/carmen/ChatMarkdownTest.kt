package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ChatMarkdownTest {

    @Test
    fun `a daily update table becomes a table between paragraphs`() {
        val blocks = ChatMarkdown.blocks(
            "עדכון יומי:\n\n| לקוח | לידים |\n|---|---:|\n| **אלפא** | 12 |\n| בטא |\n\nזהו.",
        )
        assertEquals(3, blocks.size)
        val table = blocks[1] as ChatMarkdown.Table
        assertEquals(listOf("לקוח", "לידים"), table.header)
        assertEquals(listOf(listOf("אלפא", "12"), listOf("בטא", "")), table.rows)
        assertEquals(ChatMarkdown.Paragraph("זהו."), blocks[2])
    }

    @Test
    fun `pipes without a separator line stay text`() {
        val blocks = ChatMarkdown.blocks("| a | b |\nשורה")
        assertEquals(listOf(ChatMarkdown.Paragraph("| a | b |\nשורה")), blocks)
    }

    @Test
    fun `bold, named links and bare addresses become spans`() {
        val inline = ChatMarkdown.inline("**שימו לב** ראו [הדוח](https://aios.co.il/r/1) או https://example.com/a.")
        assertEquals("שימו לב ראו הדוח או https://example.com/a.", inline.text)
        assertEquals(ChatMarkdown.Span(0, 7, bold = true), inline.spans[0])
        assertEquals("https://aios.co.il/r/1", inline.spans[1].url)
        assertEquals("הדוח", inline.text.substring(inline.spans[1].start, inline.spans[1].end))
        assertEquals("https://example.com/a", inline.spans[2].url)
    }

    @Test
    fun `headings and list marks become plain lines and bullets`() {
        val inline = ChatMarkdown.inline("## סיכום\n- אחד\n* שניים")
        assertEquals("סיכום\n• אחד\n• שניים", inline.text)
        assertTrue(inline.spans.isEmpty())
    }
}
