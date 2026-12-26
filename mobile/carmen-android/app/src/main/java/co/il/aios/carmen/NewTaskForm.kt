package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

/** A campaigner of the app's organization a new task can be assigned to. */
data class TaskCampaigner(val id: String, val name: String)

/** What the user filled in the new-task dialog; [client] is required, the rest optional. */
data class NewTask(
    val title: String,
    val client: RecordingTarget?,
    val campaigner: TaskCampaigner?,
    val dueDate: LocalDate?,
) {
    val ready: Boolean get() = title.isNotBlank() && client != null
}

/**
 * What the new-task dialog sends to `carmen_app_create_task` and `carmen_app_task_campaigners`.
 * The server checks the user's role and that the client and campaigner belong to the app's
 * organization; a campaigner who picks nobody gets the task.
 */
object NewTaskForm {

    fun createBody(tenantId: String, task: NewTask): JSONObject = JSONObject()
        .put("p_tenant_id", tenantId)
        .put("p_title", task.title.trim())
        .put("p_client_id", task.client?.id ?: JSONObject.NULL)
        .put("p_campaigner_id", task.campaigner?.id ?: JSONObject.NULL)
        .put("p_due_date", task.dueDate?.toString() ?: JSONObject.NULL)

    fun campaignersBody(tenantId: String): JSONObject = JSONObject().put("p_tenant_id", tenantId)

    fun parseCampaigners(rows: JSONArray): List<TaskCampaigner> = (0 until rows.length()).mapNotNull { index ->
        val row = rows.optJSONObject(index) ?: return@mapNotNull null
        TaskCampaigner(
            id = row.text("id") ?: return@mapNotNull null,
            name = row.text("name") ?: return@mapNotNull null,
        )
    }

    /** The new task's id: the function returns it as a JSON string. */
    fun parseId(text: String): String = text.trim().trim('"')
}
