package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant

/** A Claude project's answer written to the call's conversation by `carmen-project-reply`. */
data class ProjectReply(val id: String, val content: String, val label: String?, val createdAt: String)

/**
 * The project answers that reach a conversation (aios#1671). A question routed to a Claude
 * project gets only "I passed it on" from the brain; the answer comes later, so a running call
 * polls `carmen_project_replies` and Carmen reads each one aloud, and the chat screen shows the
 * ones of its conversations ([ProjectInbox]). Each answer is handed out once.
 */
class ProjectReplies(private val account: AiosAccount, after: String) {
    private val seen = mutableSetOf<String>()

    /** The time of the last answer handed out: only later ones are read. */
    @Volatile var after: String = after
        private set

    /** For a call: reads from a little before it started, since the phone's clock may run ahead. */
    constructor(account: AiosAccount, startedAt: Long) :
        this(account, Instant.ofEpochMilli(startedAt - CLOCK_SLACK_MS).toString())

    /** Blocking. The answers to [conversation] not handed out yet. Throws on a failed read. */
    @Synchronized
    fun poll(conversation: OrgConversation): List<ProjectReply> {
        val tenantId = account.session().tenantId
        val id = conversation.idIn(tenantId) ?: return emptyList()
        val body = JSONObject().put("p_tenant_id", tenantId).put("p_conversation_id", id).put("p_after", after)
        val fresh = parse(account.projectReplies(body)).filter { seen.add(it.id) }
        fresh.lastOrNull()?.let { after = it.createdAt }
        return fresh
    }

    companion object {
        /** How often a running call checks for answers. */
        const val POLL_MS = 4_000L
        private const val CLOCK_SLACK_MS = 60_000L
        private const val MAX_SPOKEN = 4_000

        /** The function's rows (a JSON array). Throws on anything else. */
        fun parse(json: String): List<ProjectReply> {
            val rows = JSONArray(json)
            return (0 until rows.length()).map { i ->
                val row = rows.getJSONObject(i)
                ProjectReply(
                    id = row.getString("id"),
                    content = row.optString("content"),
                    label = row.optString("project_label").takeIf { it.isNotBlank() && !row.isNull("project_label") },
                    createdAt = row.getString("created_at"),
                )
            }.filter { it.content.isNotBlank() }
        }

        /**
         * What Carmen is told so she reads the answer aloud, marked as not the user's words; in a
         * call with [project] it is that project's own answer (aios#1749), unless it comes from one of
         * [passedTo], the projects the user had a request passed to.
         */
        fun spokenNote(reply: ProjectReply, project: String? = null, passedTo: Set<String> = emptySet()): String {
            if (reply.label != null && reply.label in passedTo) {
                return ProjectCall.otherReplyNote(reply.label, reply.content.take(MAX_SPOKEN))
            }
            if (project != null) return ProjectCall.ownReplyNote(project, reply.content.take(MAX_SPOKEN))
            val from = reply.label?.let { "מהפרויקט $it" } ?: "מהפרויקט"
            return "[הודעת מערכת, לא מהמשתמש] הגיעה תשובה $from לשאלה שהועברה אליו:\n" +
                "${reply.content.take(MAX_SPOKEN)}\n" +
                "הקריאי אותה למשתמש עכשיו בקול, בלי להוסיף פרטים משלך ובלי לקרוא שוב ל-ask_carmen."
        }
    }
}
