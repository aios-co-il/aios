package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener

/** What was said in one voice conversation, in order: the user's words and Carmen's. */
class VoiceTranscript {
    private val turns = mutableListOf<Pair<String, String>>()

    @Synchronized
    fun user(text: String) = add("user", text)

    @Synchronized
    fun carmen(text: String) = add("assistant", text)

    /** The conversation so far as (role, text) pairs, the shape the brain's history takes. */
    @Synchronized
    fun turns(): List<Pair<String, String>> = turns.toList()

    /** Worth remembering only once the user said something. */
    @Synchronized
    fun worthSaving(): Boolean = turns.any { it.first == "user" }

    private fun add(role: String, text: String) {
        text.trim().takeIf { it.isNotEmpty() }?.let { turns += role to it }
    }

    /** The transcript as `ai_conversations.messages`. */
    fun messages(): JSONArray =
        JSONArray(turns().map { (role, content) -> JSONObject().put("role", role).put("content", content) })

    /** A chat title from the user's first words, like the web chat's first-message title. */
    fun title(): String = "שיחה קולית · " + (turns().firstOrNull { it.first == "user" }?.second.orEmpty()).take(TITLE_CHARS)

    private companion object {
        const val TITLE_CHARS = 50
    }
}

/**
 * Keeps a finished voice conversation in Carmen's memory. The full transcript goes to the
 * user's conversation row (the one her brain answered in during the call, or a new one) in the
 * app's organization, then `carmen-learn-from-session` turns it into memory, as the web chat
 * does when a chat ends. Without this only the questions relayed to her brain were stored, so
 * she forgot the call. The row is written through `carmen_save_voice_conversation`, which checks
 * membership in that organization, since the table's policies accept only the one the website
 * has open.
 */
class VoiceMemory(private val account: AiosAccount, private val log: EventLog) {

    /**
     * Blocking: call off the main thread. Failures are logged, never thrown. Also adds the
     * transcript to the in-app chat, in the conversation with [projectWord]'s project; [replies]
     * is the call's reader of project answers.
     */
    fun save(transcript: VoiceTranscript, conversation: OrgConversation?, projectWord: String?, replies: ProjectReplies) {
        if (!transcript.worthSaving()) return
        CarmenChat.addCall(account, CarmenChat.Call(transcript.turns(), projectWord, conversation, replies))
        runCatching {
            val tenantId = account.session().tenantId
            val id = account.saveVoiceConversation(saveRequest(tenantId, transcript, conversation?.idIn(tenantId)))
            account.callFunction("carmen-learn-from-session", JSONObject().put("ai_conversation_id", id)).use { response ->
                if (!response.isSuccessful) log.record(EventLog.Event.ERROR, "Voice memory learn: HTTP ${response.code}")
            }
            log.record(EventLog.Event.MEMORY_SAVED, "turns=${transcript.turns().size}")
        }.onFailure { log.record(EventLog.Event.ERROR, "Voice memory: ${it.message.orEmpty().take(160)}") }
    }

    companion object {
        /**
         * The arguments of `carmen_save_voice_conversation`: the transcript in [tenantId], replacing
         * the messages of [conversationId] when the call has one, else a new titled conversation.
         */
        fun saveRequest(tenantId: String, transcript: VoiceTranscript, conversationId: String?): JSONObject {
            val body = JSONObject().put("p_tenant_id", tenantId).put("p_messages", transcript.messages())
            return if (conversationId != null) body.put("p_conversation_id", conversationId) else body.put("p_title", transcript.title())
        }

        /** The conversation id in the function's reply (a JSON string). Throws on anything else. */
        fun conversationId(reply: String): String {
            val id = runCatching { JSONTokener(reply).nextValue() }.getOrNull() as? String
            return id?.takeIf { it.isNotBlank() } ?: throw IllegalStateException("no conversation id in ${reply.take(80)}")
        }
    }
}
