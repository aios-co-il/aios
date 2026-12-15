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
        assertTrue(instruction.contains("\"בודקת\""))
        assertFalse(instruction.contains("שהעברת. "))
    }

    @Test
    fun `waiting says checking in one word and keeps the user talking`() {
        val note = ProjectCall.waitingNote("לילו")
        assertTrue(note.contains("\"בודקת\""))
        assertTrue(note.contains("אפשר להמשיך לדבר"))
        assertTrue(note.contains("אל תזכירי העברה"))
    }

    @Test
    fun `a hand-off answer is silent when it only confirms`() {
        val note = ProjectCall.handedOffNote("לילו", "העברתי את הבקשה ללילו.")
        assertTrue(note.contains("העברתי את הבקשה ללילו."))
        assertTrue(note.contains("אם זה רק אישור שהבקשה הועברה, אל תגידי כלום"))
    }

    @Test
    fun `the project's reply is said as its own answer`() {
        val reply = ProjectReply(id = "1", content = "יש לך שתי פגישות היום", label = "לילו", createdAt = "t")
        val note = ProjectReplies.spokenNote(reply, "לילו")
        assertTrue(note.contains("זו התשובה שלך, לילו"))
        assertTrue(note.contains("יש לך שתי פגישות היום"))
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
