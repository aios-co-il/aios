package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class BrainStreamTest {
    private fun parse(vararg lines: String) = BrainStream().apply { lines.forEach(::accept) }

    @Test
    fun `joins streamed tokens into the answer`() {
        val stream = parse(
            """data: {"type":"token","content":"יש "}""",
            """data: {"type":"token","content":"3 לידים"}""",
            "data: [DONE]",
        )
        assertEquals("יש 3 לידים", stream.answer())
    }

    @Test
    fun `keeps the conversation id for the next question`() {
        val stream = parse("""data: {"type":"conversation_id","id":"c-1"}""")
        assertEquals("c-1", stream.conversationId)
    }

    @Test
    fun `reports an error sent inside a 200 stream`() {
        val stream = parse("""data: {"type":"error","message":"no tenant"}""")
        assertEquals("נתקלתי בשגיאה במערכת: no tenant", stream.answer())
    }

    @Test
    fun `keeps the partial answer when the run fails midway`() {
        val stream = parse(
            """data: {"type":"token","content":"התחלתי"}""",
            """data: {"type":"done","success":false}""",
        )
        assertEquals("התחלתי\n(שים לב: הפעולה נקטעה בשגיאה: הפעולה נכשלה)", stream.answer())
    }

    @Test
    fun `ignores keep-alives and broken lines`() {
        val stream = parse(": ping", "data: {broken", "")
        assertEquals("לא נמצאה תשובה.", stream.answer())
    }

    @Test
    fun `progress shows until the answer text arrives`() {
        val stream = BrainStream()
        assertTrue(stream.accept("""data: {"type":"status","content":"בודקת את הלקוחות"}"""))
        assertEquals("בודקת את הלקוחות", stream.partial())
        assertTrue(stream.accept("""data: {"type":"tool_call","tool":"list_clients"}"""))
        assertEquals("בודקת במערכת…", stream.partial())
        assertTrue(stream.accept("""data: {"type":"token","content":"יש לך 3 לקוחות"}"""))
        assertEquals("יש לך 3 לקוחות", stream.partial())
        assertFalse(stream.accept("""data: {"type":"done","success":true}"""))
    }

    @Test
    fun `a hand-off is read from its event, whatever the server writes with it`() {
        val project = parse(
            """data: {"type":"token","content":"רגע, אני על זה.\n\n"}""",
            """data: {"type":"handoff","label":"לילו","own":false}""",
            """data: {"type":"token","content":"נוסח חדש לגמרי"}""",
        )
        assertEquals("לילו", ChatHandOff.projectOf(project.answer()))
        assertEquals("", project.partial())

        val own = parse("""data: {"type":"handoff","label":"קלוד שלי","own":true}""")
        assertEquals("קלוד שלי", ChatHandOff.ownClaudeOf(own.answer()))
    }

    @Test
    fun `a conversation is continued only in its own organization`() {
        val conversation = OrgConversation(tenantId = "org-p", id = "conv-1")

        assertEquals("conv-1", conversation.idIn("org-p"))
        // After the app moved to another organization, the old id is never sent with the new tenant.
        assertNull(conversation.idIn("org-m"))
    }
}
