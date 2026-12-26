package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject

/**
 * A Claude project the user may talk to (`carmen_project_routes`). A message that opens with
 * [word] goes straight to it.
 */
data class ProjectRoute(
    val id: String,
    val word: String,
    val aliases: List<String>,
    val label: String,
    val emoji: String?,
    /** The project that gets the app's messages naming no one, as the server routes them. */
    val isDefault: Boolean,
) {
    val title: String get() = listOfNotNull(emoji?.takeIf { it.isNotBlank() }, label).joinToString(" ")

    /** Whether a call opened for [projectWord] (a chat's button or "היי לילו") is with this project. */
    fun answersTo(projectWord: String): Boolean = (aliases + word).any { it.equals(projectWord, ignoreCase = true) }
}

/** Reads the user's own project routes; everyone without any sees the chat as it was. */
object ProjectRoutes {
    private const val COLUMNS = "id,trigger_word,aliases,label,emoji,is_default"

    /**
     * The REST query for [userId]'s active chat routes in [tenantId]. Both filters stand beside
     * the table's own policy, which shows a super admin only the routes they own.
     */
    fun query(tenantId: String, userId: String): String =
        "carmen_project_routes?tenant_id=eq.$tenantId&owner_user_id=eq.$userId" +
            "&active=eq.true&purpose=eq.chat&order=is_default.desc,created_at.asc&select=$COLUMNS"

    /** The rows as routes, the default first; a row without an id, word or label is left out. */
    fun parse(rows: JSONArray): List<ProjectRoute> = (0 until rows.length())
        .mapNotNull { index -> rows.optJSONObject(index)?.let(::route) }
        .sortedByDescending { it.isDefault }

    /** The rows [parse] reads back, for the phone's copy. */
    fun rows(routes: List<ProjectRoute>): JSONArray = JSONArray(
        routes.map {
            JSONObject()
                .put("id", it.id)
                .put("trigger_word", it.word)
                .put("aliases", JSONArray(it.aliases))
                .put("label", it.label)
                .put("emoji", it.emoji ?: JSONObject.NULL)
                .put("is_default", it.isDefault)
        },
    )

    private fun route(row: JSONObject): ProjectRoute? {
        val aliases = row.optJSONArray("aliases") ?: JSONArray()
        return ProjectRoute(
            id = row.text("id") ?: return null,
            word = row.text("trigger_word") ?: return null,
            aliases = (0 until aliases.length()).map { aliases.optString(it) }.filter { it.isNotBlank() },
            label = row.text("label") ?: return null,
            emoji = row.text("emoji"),
            isDefault = row.optBoolean("is_default"),
        )
    }
}

/** The field's text without outer spaces, null when missing, JSON null or blank. */
internal fun JSONObject.text(key: String): String? =
    if (isNull(key)) null else optString(key).trim().takeIf { it.isNotEmpty() }
