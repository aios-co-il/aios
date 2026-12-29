package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The chat reads the hand-off line as the assistant at work (aios#1749). */
class ChatHandOffTest {

    @Test
    fun `reads the server's hand-off line`() {
        assertEquals("לילו", ChatHandOff.projectOf("🐙 העברתי ל-לילו ✅ התשובה תגיע לכאן."))
    }

    @Test
    fun `reads Carmen's own wording of a hand-off`() {
        assertEquals("לילו", ChatHandOff.projectOf("העברתי את הבקשה ללילו, והתשובה תגיע אליך ישירות לצ'אט באפליקציה."))
        assertEquals("PA", ChatHandOff.projectOf("👀 העברתי ל-PA"))
    }

    @Test
    fun `tells the own Claude's hand-off from a project's`() {
        assertEquals("זומי", ChatHandOff.ownClaudeOf("העברתי לזומי ⏳ התשובה תופיע כאן."))
        assertEquals("קלוד שלי", ChatHandOff.ownClaudeOf("העברתי לקלוד שלי ⏳ התשובה תופיע כאן."))
        assertEquals("קלוד שלי", ChatHandOff.projectOf("העברתי לקלוד שלי ⏳ התשובה תופיע כאן."))
        assertNull(ChatHandOff.ownClaudeOf("🐙 העברתי ל-לילו ✅ התשובה תגיע לכאן."))
        assertNull(ChatHandOff.ownClaudeOf("יש לך שתי פגישות היום."))
    }

    @Test
    fun `a real answer is not a hand-off`() {
        assertNull(ChatHandOff.projectOf("יש לך שתי פגישות היום."))
        assertNull(ChatHandOff.projectOf("העברתי ל-לילו\nועוד שורה"))
    }

    @Test
    fun `reads the line after other words of the same answer`() {
        // Seen on the phone: the quick answer's "on it" and the line in one bubble.
        assertEquals("לילו", ChatHandOff.projectOf("רגע, אני על זה.\n\nהעברתי ל-לילו 🐙 התשובה תגיע לכאן."))
        assertNull(ChatHandOff.projectOf("בוצע.\n\nהעברתי לשיווק את הבקשה."))
    }

    @Test
    fun `only the server's own line counts as one when a kept chat is read`() {
        assertTrue(ChatHandOff.isServerLine("העברתי ל-לילו התשובה תגיע לכאן."))
        assertTrue(ChatHandOff.isServerLine("העברתי לזומי ⏳ התשובה תופיע כאן."))
        assertFalse(ChatHandOff.isServerLine("העברתי לשיווק, והם יכינו עיצוב."))
    }

    @Test
    fun `reads its own line back`() {
        assertEquals("לילו", ChatHandOff.projectOf(ChatHandOff.line("לילו", own = false)))
        assertNull(ChatHandOff.ownClaudeOf(ChatHandOff.line("לילו", own = false)))
        assertEquals("קלוד שלי", ChatHandOff.ownClaudeOf(ChatHandOff.line("קלוד שלי", own = true)))
    }

    @Test
    fun `the dots follow the words at work`() {
        assertEquals("אני בודקת את זה • •", WorkingDots.frame("אני בודקת את זה", 1))
        assertEquals("•", WorkingDots.frame("", 0))
    }
}
