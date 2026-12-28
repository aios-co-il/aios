package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** The chat reads Carmen's hand-off line as "the project is answering" (aios#1749). */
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
    fun `the waiting line names the project`() {
        assertEquals("לילו עונה…", ChatHandOff.waitingLine("לילו"))
    }
}
