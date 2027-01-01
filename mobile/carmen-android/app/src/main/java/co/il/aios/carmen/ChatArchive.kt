package co.il.aios.carmen

import android.content.Context
import androidx.core.content.edit
import org.json.JSONArray
import org.json.JSONObject

/** The chat screen's conversations as the phone keeps them between runs. */
data class StoredChats(
    val routes: List<ProjectRoute>,
    /** The key of the conversation last on screen ([StoredChat.key]). */
    val selected: String?,
    val chats: List<StoredChat>,
)

/** One conversation; [key] is its project route's id, null for the assistant's own. */
data class StoredChat(
    val key: String?,
    val conversation: OrgConversation?,
    val messages: List<CarmenChat.Message>,
    val watches: List<StoredWatch>,
    val unread: Int,
)

/** A [ReplyWatch] at rest; [after] is the last answer already shown. */
data class StoredWatch(val conversation: OrgConversation, val after: String, val askedAt: Long, val waitingLine: String?)

/**
 * App-private storage of the conversations with Claude projects, per user and organization
 * ([AiosAccount.choiceOwner]), so an answer that comes after the app closed still joins its
 * conversation. Sign-out clears it.
 */
class ChatArchive(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun read(owner: String): StoredChats? = prefs.getString(owner, null)?.let { decode(it) }

    fun write(owner: String, chats: StoredChats) = prefs.edit { putString(owner, encode(chats)) }

    fun remove(owner: String) = prefs.edit { remove(owner) }

    fun clear() = prefs.edit { clear() }

    companion object {
        private const val PREFS = "carmen_chats"
        const val MAX_MESSAGES = 40

        fun encode(chats: StoredChats): String = JSONObject()
            .put("routes", ProjectRoutes.rows(chats.routes))
            .put("selected", chats.selected ?: JSONObject.NULL)
            .put("chats", JSONArray(chats.chats.map(::chat)))
            .toString()

        /** The stored conversations; throws on text [encode] did not write. */
        fun decode(json: String): StoredChats {
            val root = JSONObject(json)
            return StoredChats(
                routes = ProjectRoutes.parse(root.getJSONArray("routes")),
                selected = root.text("selected"),
                chats = root.getJSONArray("chats").objects().map(::readChat),
            )
        }

        private fun chat(chat: StoredChat): JSONObject = JSONObject()
            .put("key", chat.key ?: JSONObject.NULL)
            .put("conversation", chat.conversation?.let(::conversation) ?: JSONObject.NULL)
            .put("unread", chat.unread)
            .put("messages", JSONArray(chat.messages.takeLast(MAX_MESSAGES).map(::message)))
            .put("watches", JSONArray(chat.watches.map(::watch)))

        private fun readChat(row: JSONObject) = StoredChat(
            key = row.text("key"),
            conversation = row.optJSONObject("conversation")?.let(::readConversation),
            messages = row.getJSONArray("messages").objects().map(::readMessage),
            watches = row.getJSONArray("watches").objects().map(::readWatch),
            unread = readUnread(row),
        )

        /** Up to app 0.9.35 the phone kept only whether something was unread: that reads as one message. */
        private fun readUnread(row: JSONObject): Int =
            if (row.opt("unread") == true) 1 else row.optInt("unread")

        private fun conversation(conversation: OrgConversation): JSONObject =
            JSONObject().put("tenant", conversation.tenantId).put("id", conversation.id)

        private fun readConversation(row: JSONObject) = OrgConversation(row.getString("tenant"), row.getString("id"))

        /** Pictures stay out: the message keeps the label the brain read for them. */
        private fun message(message: CarmenChat.Message): JSONObject = JSONObject()
            .put("role", message.role.api)
            .put("text", ChatPictures.turnText(message.text, message.pictures.size))
            .put("call", message.callStart)
            .put("in_call", message.inCall)
            .put("surface", message.surface?.api ?: JSONObject.NULL)
            .put("at", message.at)
            .put("here", message.typedHere)

        private fun readMessage(row: JSONObject): CarmenChat.Message {
            val role = CarmenChat.Role.entries.first { it.api == row.getString("role") }
            return CarmenChat.Message(
                role = role,
                text = row.getString("text"),
                callStart = row.optBoolean("call"),
                inCall = row.optBoolean("in_call"),
                surface = row.text("surface")?.let { name -> Surface.entries.firstOrNull { it.api == name } },
                at = row.optLong("at"),
                typedHere = row.optBoolean("here", true),
            )
        }

        private fun watch(watch: StoredWatch): JSONObject = JSONObject()
            .put("conversation", conversation(watch.conversation))
            .put("after", watch.after)
            .put("asked_at", watch.askedAt)
            .put("waiting", watch.waitingLine ?: JSONObject.NULL)

        private fun readWatch(row: JSONObject) = StoredWatch(
            conversation = readConversation(row.getJSONObject("conversation")),
            after = row.getString("after"),
            askedAt = row.getLong("asked_at"),
            waitingLine = row.text("waiting"),
        )

        private fun JSONArray.objects(): List<JSONObject> = (0 until length()).map { getJSONObject(it) }
    }
}
