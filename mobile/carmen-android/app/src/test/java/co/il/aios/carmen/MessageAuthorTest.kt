package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Test

class MessageAuthorTest {
    private val projects = setOf("לילו" to "🐙", "CTO" to "🛠️", "שיווק" to MessageAuthor.DEFAULT_EMOJI, "a*b" to "🐙")
    private fun split(text: String) = MessageAuthor.split(text) { label, emoji -> (label to emoji) in projects }

    @Test
    fun `a project header becomes the author and leaves the bubble`() {
        assertEquals(
            MessageAuthor.Signed("לילו", "✅ שלחתי למירה את הסרטונים.", "🐙"),
            split("🐙 *לילו*\n✅ שלחתי למירה את הסרטונים."),
        )
    }

    @Test
    fun `the project emoji repeated at the start goes too`() {
        assertEquals("היי דוד, כאן.", split("🐙 *לילו*\n🐙 היי דוד, כאן.").body)
    }

    @Test
    fun `another project keeps its name for the avatar`() {
        assertEquals("CTO", split("🛠️ *CTO*\nמצאתי.").label)
    }

    @Test
    fun `a route with no emoji opens with its bold label alone`() {
        assertEquals(MessageAuthor.Signed("שיווק", "מוכן.", ""), split("*שיווק*\nמוכן."))
    }

    @Test
    fun `a label with a star still parses`() {
        assertEquals("a*b", split("🐙 *a*b*\nשלום").label)
    }

    @Test
    fun `an ordinary bold heading stays in the answer`() {
        val text = "✅ *סיכום*\nהכול נשלח."
        assertEquals(MessageAuthor.Signed(null, text), split(text))
    }

    @Test
    fun `a project no longer listed keeps its header`() {
        val text = "🧪 *ניסוי*\nתשובה"
        assertEquals(MessageAuthor.Signed(null, text), split(text))
    }

    @Test
    fun `the header emoji of a route`() {
        assertEquals("", MessageAuthor.headerEmoji("  "))
        assertEquals("🐙", MessageAuthor.headerEmoji("🐙"))
    }
}
