package co.il.aios.carmen

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ProjectRepliesTest {

    @Test
    fun `reads the function rows and skips empty answers`() {
        val rows = ProjectReplies.parse(
            """[{"id":"a","content":"🧭 *PA*\nנקבע","project_label":"PA","created_at":"2026-12-07T21:50:00+00:00"},
               {"id":"b","content":"  ","project_label":"PA","created_at":"2026-12-07T21:51:00+00:00"},
               {"id":"c","content":"תשובה","project_label":null,"created_at":"2026-12-07T21:52:00+00:00"}]""",
        )

        assertEquals(listOf("a", "c"), rows.map { it.id })
        assertEquals("PA", rows[0].label)
        assertNull(rows[1].label)
    }

    @Test
    fun `the spoken note names the project and holds the answer`() {
        val note = ProjectReplies.spokenNote(ProjectReply("a", "הפגישה נקבעה", "PA", "2026-12-07T21:50:00Z"))

        assertTrue(note.startsWith("[הודעת מערכת, לא מהמשתמש]"))
        assertTrue(note.contains("מהפרויקט PA"))
        assertTrue(note.contains("הפגישה נקבעה"))
    }

    @Test
    fun `a question handed to the user's own Claude waits for its answer`() {
        val result = ConversationTools.ownClaudeResult("העברתי לזומי ⏳ התשובה תופיע כאן.")

        assertTrue(result!!.handedOff)
        assertTrue(!result.output.contains("העברתי"))
        assertNull(ConversationTools.ownClaudeResult("יש לך שתי פגישות היום."))
    }

    @Test
    fun `only the own Claude's answer is said as its own`() {
        val own = ProjectReply("a", "יש פגישה ב-10.", "קלוד שלי", "2026-12-28T10:00:00Z")
        val project = ProjectReply("b", "נקבע", "PA", "2026-12-28T10:00:01Z")

        assertEquals("קלוד שלי", ConversationTools.speaksAs(own, project = null, ownClaude = "קלוד שלי"))
        assertNull(ConversationTools.speaksAs(project, project = null, ownClaude = "קלוד שלי"))
        assertNull(ConversationTools.speaksAs(own, project = null, ownClaude = null))
        assertEquals("לילו", ConversationTools.speaksAs(project, project = "לילו", ownClaude = "קלוד שלי"))
    }

    @Test
    fun `a project call opens every question with the project word`() {
        assertEquals("לילו מה יש לי מחר", ConversationTools.projectQuestion("לילו", " מה יש לי מחר "))
        assertEquals("לילו, מה יש לי מחר", ConversationTools.projectQuestion("לילו", "לילו, מה יש לי מחר"))
        assertEquals("מה יש לי מחר", ConversationTools.projectQuestion(null, "מה יש לי מחר"))
        assertEquals("כרמן, מה יש לי מחר", ConversationTools.projectQuestion("לילו", "כרמן, מה יש לי מחר"))
        assertEquals("קרמן, מה יש לי מחר", ConversationTools.projectQuestion("לילו", "קרמן, מה יש לי מחר"))
        assertEquals("היי מיני מי תזכירי לי", ConversationTools.projectQuestion("לילו", "היי מיני מי תזכירי לי"))
        assertEquals("לילו כרמנית", ConversationTools.projectQuestion("לילו", "כרמנית"))
        assertEquals("כרמן מה עוד", ConversationTools.projectQuestion(ConversationTools.CARMEN, "מה עוד"))
        assertEquals("כרמן, מה עוד", ConversationTools.projectQuestion(ConversationTools.CARMEN, "כרמן, מה עוד"))
        assertEquals("כרמן כרמנית", ConversationTools.projectQuestion(ConversationTools.CARMEN, "כרמנית"))
        assertEquals("כרמן כרמן; מה עוד", ConversationTools.projectQuestion(ConversationTools.CARMEN, "כרמן; מה עוד"))
        assertEquals("לילו לילושה", ConversationTools.projectQuestion("לילו", "לילושה"))
    }

    @Test
    fun `a realtime project note is a system message with the instruction`() {
        val event = ProjectCall.realtimeNote("לילו")
        val item = event.getJSONObject("item")

        assertEquals("conversation.item.create", event.getString("type"))
        assertEquals("system", item.getString("role"))
        assertTrue(item.getJSONArray("content").getJSONObject(0).getString("text").contains("\"לילו\""))
    }

    @Test
    fun `an elevenlabs contextual update carries the text`() {
        val event: JSONObject = ElevenLabsProtocol.contextualUpdate("x")

        assertEquals("contextual_update", event.getString("type"))
        assertEquals("x", event.getString("text"))
    }
}
