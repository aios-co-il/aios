package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject

/** What a recording can be assigned to; [key] is the server's name for it. */
enum class TargetKind(val key: String) { CLIENT("client"), LEAD("lead") }

/** A client or lead the user may pick: its [detail] is a lead's company or phone. */
data class RecordingTarget(val kind: TargetKind, val id: String, val name: String, val detail: String?) {
    val label: String get() = if (detail.isNullOrBlank()) name else "$name · $detail"
}

/** What a recording is assigned to; [name] is null when the user may not see that client or lead. */
data class RecordingAssignment(val kind: TargetKind, val name: String?)

/**
 * What the recordings screen's menu sends to and reads from `carmen_app_rename_recording`,
 * `carmen_app_recording_targets`, `carmen_app_assign_recording` and
 * `carmen_app_delete_recording`. The functions check membership in the app's organization,
 * reach only the user's own uploads from the app, and offer only the clients and leads the
 * user's role shows on the website.
 */
object RecordingTargets {

    fun renameBody(tenantId: String, recordingId: String, topic: String): JSONObject =
        recordingBody(tenantId, recordingId).put("p_topic", topic.trim())

    fun deleteBody(tenantId: String, recordingId: String): JSONObject = recordingBody(tenantId, recordingId)

    fun searchBody(tenantId: String, kind: TargetKind, search: String): JSONObject = JSONObject()
        .put("p_tenant_id", tenantId)
        .put("p_kind", kind.key)
        .put("p_search", search.trim())

    /** Without a [target] the recording is left unassigned. */
    fun assignBody(tenantId: String, recordingId: String, target: RecordingTarget?): JSONObject {
        val body = recordingBody(tenantId, recordingId)
        return if (target == null) body else body.put("p_kind", target.kind.key).put("p_target_id", target.id)
    }

    /** The Storage API's request to remove [paths] from a bucket. */
    fun removeFilesBody(paths: List<String>): JSONObject = JSONObject().put("prefixes", JSONArray(paths))

    fun parse(rows: JSONArray, kind: TargetKind): List<RecordingTarget> = (0 until rows.length()).mapNotNull { index ->
        val row = rows.optJSONObject(index) ?: return@mapNotNull null
        RecordingTarget(
            kind = kind,
            id = row.text("id") ?: return@mapNotNull null,
            name = row.text("name") ?: return@mapNotNull null,
            detail = row.text("detail"),
        )
    }

    /** The assignment in a row of `carmen_app_list_recordings`, or null when it has none. */
    fun assignmentOf(row: JSONObject): RecordingAssignment? {
        val kind = TargetKind.entries.firstOrNull { it.key == row.text("assigned_kind") } ?: return null
        return RecordingAssignment(kind, row.text("assigned_name"))
    }

    private fun recordingBody(tenantId: String, recordingId: String): JSONObject = JSONObject()
        .put("p_tenant_id", tenantId)
        .put("p_recording_id", recordingId)
}
