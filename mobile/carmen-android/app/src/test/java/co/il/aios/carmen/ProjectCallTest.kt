package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** In a project call the user talks to the project itself, never to someone passing it on (aios#1749). */
class ProjectCallTest {

    @Test
    fun `the call speaks as the project and never says it passes requests on`() {
        val instruction = ProjectCall.instruction("לילו")
        assertTrue(instruction.contains("את \"לילו\" עצמה"))
        assertTrue(instruction.contains("אל תזכירי העברה"))
        assertTrue(instruction.contains("בלי לומר לפני כן"))
        assertFalse(instruction.contains("שהעברת. "))
    }

    @Test
    fun `the call answers at once what it already knows and checks what may have changed`() {
        val instruction = ProjectCall.instruction("לילו")
        assertFalse(instruction.contains("גם לא על שאלה קטנה"))
        assertTrue(instruction.contains("עני מיד בעצמך, בלי ask_carmen"))
        assertTrue(instruction.contains("שאלה מה פתוח, מה המצב"))
        assertTrue(instruction.contains("אל תציגי מידע ישן כאילו נבדק עכשיו"))
    }

    @Test
    fun `waiting says what is already known, not checking again`() {
        val note = ProjectCall.waitingNote("לילו", saidWait = false)
        assertTrue(note.contains("פעם אחת"))
        assertTrue(note.contains("עם הזמן שבו עודכן"))
        assertTrue(note.contains("אל תזכירי העברה"))
    }

    @Test
    fun `the hand-off line never reaches the call`() {
        val result = ConversationTools.projectResult("לילו", "העברתי ל-לילו 🐙 התשובה תגיע לכאן.")
        assertTrue(result.handedOff)
        assertFalse(result.output.contains("העברתי"))
    }

    @Test
    fun `an error from the brain is said`() {
        val result = ConversationTools.projectResult("לילו", "לא הצלחתי לגשת למערכת כרגע.")
        assertFalse(result.handedOff)
        assertTrue(result.output.contains("לא הצלחתי לגשת למערכת כרגע."))
    }

    @Test
    fun `the project's reply is said as its own answer`() {
        val reply = ProjectReply(id = "1", content = "יש לך שתי פגישות היום", label = "לילו", createdAt = "t")
        val note = ProjectReplies.spokenNote(reply, "לילו")
        assertTrue(note.contains("זו התשובה שלך, לילו"))
        assertTrue(note.contains("יש לך שתי פגישות היום"))
        assertTrue(note.contains("עד שלושה משפטים קצרים"))
        assertFalse(note.contains("מהפרויקט"))
    }

    @Test
    fun `a Carmen call still hears the reply as a project's`() {
        val reply = ProjectReply(id = "1", content = "תשובה", label = "CTO", createdAt = "t")
        assertTrue(ProjectReplies.spokenNote(reply).contains("מהפרויקט CTO"))
    }

    @Test
    fun `a project call opens with the project's own line`() {
        assertEquals("כן, אני כאן.", ProjectCall.GREETING)
    }
}
