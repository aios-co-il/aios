package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Test

class MessageAuthorTest {

    @Test
    fun `a project header becomes the author and leaves the bubble`() {
        assertEquals(
            MessageAuthor.Signed("לילו", "✅ שלחתי למירה את הסרטונים."),
            MessageAuthor.split("🐙 *לילו*\n✅ שלחתי למירה את הסרטונים."),
        )
    }

    @Test
    fun `the project emoji repeated at the start goes too`() {
        assertEquals(MessageAuthor.Signed("לילו", "היי דוד, כאן."), MessageAuthor.split("🐙 *לילו*\n🐙 היי דוד, כאן."))
    }

    @Test
    fun `another project keeps its name for the avatar`() {
        assertEquals("CTO", MessageAuthor.split("🛠️ *CTO*\nמצאתי.").label)
    }

    @Test
    fun `a message without a header stays as it is`() {
        val text = "*חשוב* לבדוק היום"
        assertEquals(MessageAuthor.Signed(null, text), MessageAuthor.split(text))
    }
}
