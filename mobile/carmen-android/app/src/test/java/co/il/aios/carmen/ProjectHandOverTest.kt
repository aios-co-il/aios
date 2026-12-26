package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** "תעבירי לפיתוח" in a Lilo call goes to the development project itself, not through Lilo's. */
class ProjectHandOverTest {
    private val lilo = route("לילו", "PA")
    private val cto = route("CTO", "סי טי או", "פיתוח")
    private val marketing = route("שיווק", "מנהל שיווק")
    private val routes = listOf(lilo, cto, marketing)

    private fun route(word: String, vararg aliases: String) =
        ProjectRoute(id = word, word = word, aliases = aliases.toList(), label = word, emoji = null, isDefault = word == "לילו")

    private fun handedTo(question: String) = ConversationTools.handedTo("לילו", question, routes)

    @Test
    fun `a request passed on goes to the named project`() {
        assertEquals(cto, handedTo("תעבירי לפיתוח לשפר את צליל ההמתנה"))
        assertEquals(cto, handedTo("אני רוצה להעביר את זה ל-CTO"))
        assertEquals(cto, handedTo("תשלחי את הבקשה לצוות הפיתוח"))
        assertEquals(cto, handedTo("CTO לבדוק למה האתר איטי"))
        assertEquals(marketing, handedTo("תגידי למנהל שיווק להכין דוח"))
        assertEquals("CTO תעבירי לפיתוח לשפר", ConversationTools.projectQuestion(cto.word, "תעבירי לפיתוח לשפר"))
    }

    @Test
    fun `a report or a refusal passes nothing on`() {
        assertNull(handedTo("תבדקי אם שלחנו לפיתוח את הדוח"))
        assertNull(handedTo("אורי העביר לפיתוח את הדוח?"))
        assertNull(handedTo("אל תעבירי לפיתוח את הדוח"))
        assertNull(handedTo("ואל תעבירי לפיתוח את הדוח"))
        assertEquals(cto, handedTo("תשפרי את הצליל ותעבירי לפיתוח"))
    }

    @Test
    fun `a project whose name only begins the same is another one`() {
        assertNull(handedTo("תעבירי ל-CTO2 את הדוח"))
        assertNull(handedTo("תעבירי ל-CTO_dev את הדוח"))
        assertEquals(cto, handedTo("תעבירי ל-CTO את הדוח"))
    }

    @Test
    fun `anything else stays with the call's project`() {
        assertNull(handedTo("מה המצב בפיתוח של האפליקציה?"))
        assertNull(handedTo("תשלחי לאורי הודעה"))
        assertNull(handedTo("PA מה פתוח"))
        assertNull(handedTo("כרמן, תעבירי לפיתוח"))
    }

    @Test
    fun `she only says she is checking, and reads the answer as that project's`() {
        assertTrue(ProjectCall.passedOnNote("CTO").contains("רגע, בודקת"))
        assertTrue(ProjectCall.passedOnNote("CTO").contains("בלי להזכיר העברה"))
        val reply = ProjectReply(id = "1", content = "תוקן", label = "CTO", createdAt = "t")
        assertTrue(ProjectReplies.spokenNote(reply, "לילו", setOf("CTO")).contains("הגיעה תשובה מ-CTO"))
        assertTrue(ProjectReplies.spokenNote(reply, "לילו").contains("זו התשובה שלך, לילו"))
    }

    @Test
    fun `she says she is checking once for each request`() {
        val asked = listOf("assistant" to "רגע, אני בודקת", "user" to "מה פתוח?")
        assertFalse(ProjectCall.saidWait(asked))
        assertTrue(ProjectCall.saidWait(asked + ("assistant" to "שנייה, אני בודקת.")))

        assertTrue(ProjectCall.waitingNote("לילו", saidWait = false).contains("פעם אחת"))
        val silent = ProjectCall.waitingNote("לילו", saidWait = true)
        assertTrue(silent.contains("אל תגידי שוב"))
        assertFalse(silent.contains("אמרי רק"))
    }
}
