package co.il.aios.carmen

import android.content.Context
import android.graphics.Bitmap
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.widget.Toast
import java.time.Instant
import kotlin.concurrent.thread

/**
 * The chat screen's conversations, kept for the app's lifetime so leaving the screen loses
 * nothing: one with the organization's assistant, or for a user with Claude projects one per
 * project ([ProjectRoute]), where the default project stands in for the assistant as it does on
 * the server. A user with projects finds them again after the app restarts ([ChatArchive]).
 * Main thread only, except where noted.
 */
object CarmenChat {
    enum class Role(val api: String) { USER("user"), CARMEN("assistant") }

    /**
     * One message; [pictures] are the thumbnails of the pictures sent with it. [callStart] marks
     * the first turn of a live conversation's transcript and [inCall] every turn of it. [surface]
     * is where the server says it was said, null until the server has it ([SharedThread]); [at]
     * is its time, 0 when not known; [typedHere] is false for what came from the server only.
     */
    data class Message(
        val role: Role,
        val text: String,
        val pictures: List<Bitmap> = emptyList(),
        val callStart: Boolean = false,
        val inCall: Boolean = false,
        val surface: Surface? = null,
        val at: Long = 0,
        val typedHere: Boolean = true,
    )

    /**
     * One entry of the project picker; [project] is null for the organization's assistant, and
     * [unread] counts the messages that came there while another conversation was on screen.
     */
    data class Choice(val project: ProjectRoute?, val unread: Int)

    /** A finished call, for [addCall]. */
    class Call(
        val turns: List<Pair<String, String>>,
        /** The project the call was opened for, null for Carmen herself. */
        val projectWord: String?,
        val conversation: OrgConversation?,
        /** The call's own reader, so an answer it already spoke does not show again. */
        val replies: ProjectReplies,
    )

    /** An answer is being written, so neither the conversation nor the organization changes now. */
    @Volatile var busy = false

    /** The key of the conversation on screen: its project's route id, null for the assistant. */
    var selectedKey: String? = null
        private set
    private val chats = mutableMapOf<String?, ChatThread>()
    private var routes: List<ProjectRoute> = emptyList()

    /** Whose conversations these are ([AiosAccount.choiceOwner]). */
    private var owner: String? = null
    private var account: AiosAccount? = null

    /** The next message's pictures, kept here so turning the phone loses none. */
    val pending = PendingPictures<AttachedPicture>()

    /** Called when a conversation changed; the chat screen on top sets it. */
    var onChanged: (() -> Unit)? = null

    /** Called when [pending] changes; the open chat screen sets it. */
    var onPicturesChanged: (() -> Unit)? = null

    private val main = Handler(Looper.getMainLooper())
    private const val TAG = "CarmenChat"

    /** The conversation on screen. */
    val current: ChatThread get() = chat(selectedKey)

    /** Takes up [account]'s conversations, dropping those of another user or organization. */
    fun open(account: AiosAccount) {
        this.account = account
        val now = account.choiceOwner
        if (now == owner) return

        reset()
        owner = now ?: return
        val stored = runCatching { account.chats.read(now) }
            .onFailure { Log.w(TAG, "Reading the stored conversations failed; starting over", it) }
            .getOrNull() ?: return
        routes = stored.routes
        stored.chats.forEach { chats[it.key] = restore(it, account) }
        select(stored.selected)
    }

    /**
     * Forgets the conversations after the app moved to another organization, so neither their
     * history nor their conversation ids go with the new one.
     */
    fun reset() {
        chats.clear()
        routes = emptyList()
        selectedKey = null
        owner = null
    }

    /** The user's project whose answer header is [label] with [emoji], or null. */
    fun routeNamed(label: String, emoji: String): ProjectRoute? =
        routes.firstOrNull { it.label == label && MessageAuthor.headerEmoji(it.emoji) == emoji }

    /** The picker's entries, the default project first; empty without projects. */
    fun choices(): List<Choice> {
        if (routes.isEmpty()) return emptyList()
        val projects = if (hasDefault()) routes else listOf<ProjectRoute?>(null) + routes
        return projects.map { Choice(it, chats[it?.id]?.unread ?: 0) }
    }

    /** Shows the conversation with the project of route [key], or the first one when it is gone. */
    fun select(key: String?) {
        selectedKey = if (choices().any { it.project?.id == key }) key else firstKey()
        current.unread = 0
        store()
    }

    /** Reads the user's projects in the background; a change shows at once, or on the next visit while [busy]. */
    fun refreshRoutes(account: AiosAccount) {
        val asked = owner ?: return
        thread(name = "carmen-project-routes") {
            val read = runCatching { account.projectRoutes() }
                .onFailure { Log.w(TAG, "Reading the projects failed; keeping the last ones", it) }
                .getOrNull() ?: return@thread
            main.post { if (owner == asked && !busy && read != routes) applyRoutes(read) }
        }
    }

    private fun applyRoutes(read: List<ProjectRoute>) {
        routes = read
        // What was typed before the projects were known went to the default one.
        if (hasDefault()) {
            chats.remove(null)?.let { early ->
                val chat = chats.getOrPut(firstKey()) { early }
                if (chat !== early) chat.messages += early.messages
            }
        }
        chats.forEach { (key, chat) -> chat.project = routes.firstOrNull { it.id == key } ?: chat.project }
        select(selectedKey)
        changed()
    }

    fun add(chat: ChatThread, role: Role, text: String, pictures: List<Bitmap> = emptyList()) {
        chat.messages += Message(role, text, pictures, at = System.currentTimeMillis())
        changed()
    }

    /**
     * Adds the brain's [answer] to [chat]. A line that only hands the message to a project stays
     * off the screen while the project works (aios#1749); its own answer comes through
     * [ProjectInbox], also when the project could not be reached at once and got it later.
     */
    fun answered(chat: ChatThread, answer: String) {
        val handedOff = ChatHandOff.projectOf(answer) != null
        val conversation = chat.conversation
        val account = account
        if ((handedOff || chat.project != null) && conversation != null && account != null) {
            // The conversation is this chat's own, so every answer in it is new here.
            val watch = chat.watches.firstOrNull { it.conversation == conversation }
                ?: ReplyWatch(conversation, ProjectReplies(account, Instant.EPOCH.toString()), 0)
            watch.askedAt = System.currentTimeMillis()
            if (handedOff) watch.waitingLine = answer
            chat.keep(watch)
            if (handedOff) return changed()
        }
        add(chat, Role.CARMEN, answer)
    }

    /** The conversations whose project answers are to be read now. */
    fun dueWatches(now: Long): List<ReplyWatch> = chats.values.flatMap { it.watches }.filter { it.isDue(now) }

    /** Adds the answers [ProjectInbox] read; those of conversations forgotten meanwhile are dropped. */
    fun deliver(answers: List<Pair<ReplyWatch, List<ProjectReply>>>, now: Long) {
        var added = false
        answers.forEach { (watch, replies) ->
            val chat = chats.values.firstOrNull { watch in it.watches } ?: return@forEach
            watch.readAt = now
            val line = ChatHandOff.SLOW.takeIf { replies.isEmpty() && watch.gaveUp(now) }
            val answers = replies.map { it.content } + listOfNotNull(line)
            if (answers.isEmpty()) return@forEach

            watch.waitingLine = null
            added = true
            // The shared thread may have brought an answer a moment earlier.
            val news = answers.filterNot(chat::hasFromServer)
            chat.messages += news.map { Message(Role.CARMEN, it, at = now) }
            chat.arrived(news.size, onScreen = chat === current)
        }
        if (added) changed()
    }

    /**
     * Shows what the user said everywhere with the project of route [key], or with their own
     * Claude when it is null; not while an answer is written.
     */
    fun showThread(key: String?, said: List<Message>) {
        val chat = chats[key] ?: return
        if (busy) return
        val merged = SharedThread.merge(said, chat.messages, System.currentTimeMillis())
        if (merged == chat.messages) return
        chat.messages.clear()
        chat.messages += merged
        changed()
    }

    /**
     * Adds a finished live conversation's turns to the conversation with its project (else the
     * assistant's, or the default project's), so the chat shows it and the next typed message
     * is read with it. A project's answer that comes after the call joins it too. Any thread.
     */
    fun addCall(account: AiosAccount, call: Call) {
        val said = call.turns.filter { it.second.isNotBlank() }
        if (said.isEmpty()) return
        main.post {
            open(account)
            val organization = account.organization?.id
            if (call.conversation != null && call.conversation.tenantId != organization) return@post

            val project = call.projectWord?.let { word -> routes.firstOrNull { it.answersTo(word) } }
            val chat = chat(project?.id ?: firstKey())
            said.forEachIndexed { index, (role, text) ->
                val who = if (role == Role.USER.api) Role.USER else Role.CARMEN
                chat.messages += Message(who, text, callStart = index == 0, inCall = true, at = System.currentTimeMillis())
            }
            if (routes.isNotEmpty() && call.conversation != null) {
                chat.keep(ReplyWatch(call.conversation, call.replies, System.currentTimeMillis()))
            }
            // The call was heard as it ran, so its transcript counts as one message.
            chat.arrived(1, onScreen = chat === current)
            changed()
        }
    }

    private fun chat(key: String?): ChatThread =
        chats.getOrPut(key) { ChatThread(routes.firstOrNull { it.id == key }) }

    private fun hasDefault(): Boolean = routes.firstOrNull()?.isDefault == true

    private fun firstKey(): String? = routes.firstOrNull()?.takeIf { it.isDefault }?.id

    private fun changed() {
        store()
        onChanged?.invoke()
    }

    /** Keeps the conversations on the phone, only for a user with projects. */
    private fun store() {
        val account = account ?: return
        val owner = owner ?: return
        if (account.choiceOwner != owner) return
        if (routes.isEmpty()) return account.chats.remove(owner)
        account.chats.write(owner, StoredChats(routes, selectedKey, chats.map { (key, chat) -> stored(key, chat) }))
    }

    private fun stored(key: String?, chat: ChatThread) = StoredChat(
        key = key,
        conversation = chat.conversation,
        messages = chat.messages,
        watches = chat.watches.map { StoredWatch(it.conversation, it.replies.after, it.askedAt, it.waitingLine) },
        unread = chat.unread,
    )

    private fun restore(stored: StoredChat, account: AiosAccount): ChatThread {
        val chat = ChatThread(routes.firstOrNull { it.id == stored.key }, stored.conversation)
        // Earlier versions kept the hand-off line as her answer.
        chat.messages += stored.messages.filterNot { it.role == Role.CARMEN && ChatHandOff.isServerLine(it.text) }
        chat.watches += stored.watches.map {
            ReplyWatch(it.conversation, ProjectReplies(account, it.after), it.askedAt, it.waitingLine)
        }
        chat.unread = stored.unread
        return chat
    }

    /**
     * Shrinks each picture that still fits the message and uploads it as the signed-in user, one
     * at a time in the background (a few full-size decodes at once can run a phone out of
     * memory); each joins [pending] only once uploaded, and each failure is logged and shown.
     * Returns how many were taken. Main thread.
     */
    fun attach(context: Context, uris: List<Uri>): Int {
        val app = context.applicationContext
        return attachEach(app, uris) { uri -> PictureShrink.shrink(app, uri, PictureLimits.CONTRACT.perPictureBudget) }
    }

    /** As [attach], for pictures made on the phone: a PDF's pages, a video's frames. Main thread. */
    fun attachRendered(context: Context, pictures: List<Pair<String, Bitmap>>): Int =
        attachEach(context.applicationContext, pictures) { (name, bitmap) ->
            PictureShrink.shrink(name, bitmap, PictureLimits.CONTRACT.perPictureBudget)
        }

    /**
     * Keeps the message from being sent while a picked file is read, as a picture's upload does,
     * and returns whether it had room to. [release] follows. Main thread.
     */
    fun hold(): Boolean = (pending.begin(1) > 0).also { if (it) onPicturesChanged?.invoke() }

    /** The file [hold] waited for is read, or failed. Main thread. */
    fun release() {
        pending.failed()
        onPicturesChanged?.invoke()
    }

    private fun <T> attachEach(app: Context, sources: List<T>, shrink: (T) -> ShrunkPicture): Int {
        val taken = sources.take(pending.begin(sources.size))
        if (taken.isEmpty()) return 0
        val account = AiosAccount(app)
        val now = System.currentTimeMillis()
        onPicturesChanged?.invoke()

        thread(name = "carmen-chat-pictures") {
            taken.forEachIndexed { index, source ->
                val result = runCatching {
                    val shrunk = shrink(source)
                    AttachedPicture(account.uploadChatPicture(shrunk.name, shrunk.jpeg, now, index), shrunk.thumbnail)
                }
                main.post {
                    result.onSuccess(pending::uploaded).onFailure {
                        pending.failed()
                        Log.w(TAG, "Attaching a picture failed", it)
                        Toast.makeText(app, R.string.chat_picture_failed, Toast.LENGTH_SHORT).show()
                    }
                    onPicturesChanged?.invoke()
                }
            }
        }
        return taken.size
    }
}
