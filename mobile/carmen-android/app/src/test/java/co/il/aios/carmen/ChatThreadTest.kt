package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ChatThreadTest {

    private val project = ProjectRoute("r1", "CTO", emptyList(), "CTO", null, isDefault = false)

    @Test
    fun `a project's conversation opens each question with its word, Carmen's name aside`() {
        val chat = ChatThread(project)

        assertEquals("CTO מה פתוח?", chat.question("מה פתוח?", 0))
        assertEquals("CTO 📎 קבצים מצורפים (2)", chat.question("", 2))
        assertEquals("כרמן, מה השעה?", chat.question("כרמן, מה השעה?", 0))
    }

    @Test
    fun `the assistant's conversation asks as typed`() {
        assertEquals("מה פתוח?", ChatThread(null).question("מה פתוח?", 0))
    }

    @Test
    fun `answers are read often at first, then slowly, then not at all`() {
        val asked = 1_000_000L

        assertEquals(0L, ReplyWatch.interval(asked, asked + 60_000))
        assertEquals(30_000L, ReplyWatch.interval(asked, asked + ChatHandOff.MAX_WAIT_MS))
        assertNull(ReplyWatch.interval(asked, asked + 4 * 24 * 60 * 60_000L))
    }

    @Test
    fun `the phone's copy keeps each conversation with its organization, answers awaited and messages`() {
        val conversation = OrgConversation("org-a", "conv-1")
        val chats = StoredChats(
            routes = listOf(project),
            selected = "r1",
            chats = listOf(
                StoredChat(
                    key = "r1",
                    conversation = conversation,
                    messages = listOf(
                        CarmenChat.Message(CarmenChat.Role.USER, "מה פתוח?", callStart = true),
                        CarmenChat.Message(CarmenChat.Role.CARMEN, "שני דברים", surface = Surface.WHATSAPP, at = 7L, typedHere = false),
                    ),
                    watches = listOf(StoredWatch(conversation, "2026-12-22T07:00:00.123456+00:00", 5L, "העברתי ל-CTO ✅")),
                    unread = 3,
                ),
                StoredChat(key = null, conversation = null, messages = emptyList(), watches = emptyList(), unread = 0),
            ),
        )

        assertEquals(chats, ChatArchive.decode(ChatArchive.encode(chats)))
    }

    @Test
    fun `messages add up as unread only while another conversation is on screen`() {
        val chat = ChatThread(project)

        chat.arrived(2, onScreen = false)
        chat.arrived(1, onScreen = false)
        chat.arrived(5, onScreen = true)

        assertEquals(3, chat.unread)
    }

    @Test
    fun `a phone's copy from before the count reads its unread mark as one message`() {
        val stored = StoredChats(listOf(project), null, listOf(StoredChat("r1", null, emptyList(), emptyList(), 0)))
        val old = ChatArchive.encode(stored)

        val marked = ChatArchive.decode(old.replace("\"unread\":0", "\"unread\":true"))
        val read = ChatArchive.decode(old.replace("\"unread\":0", "\"unread\":false"))

        assertEquals(1, marked.chats.single().unread)
        assertEquals(0, read.chats.single().unread)
    }

    @Test
    fun `the phone's copy keeps only the latest messages`() {
        val messages = (1..50).map { CarmenChat.Message(CarmenChat.Role.USER, "$it") }
        val chats = StoredChats(listOf(project), null, listOf(StoredChat("r1", null, messages, emptyList(), 0)))

        val kept = ChatArchive.decode(ChatArchive.encode(chats)).chats.single().messages

        assertEquals(ChatArchive.MAX_MESSAGES, kept.size)
        assertEquals("50", kept.last().text)
    }
}
