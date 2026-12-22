package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

/** One AIOS task as the tasks screen shows it. */
data class AppTask(
    val id: String,
    val title: String,
    val done: Boolean,
    val dueDate: LocalDate?,
    val dueTime: String?,
    val clientName: String?,
)

/** The tasks screen's chips. */
enum class TaskFilter { TODAY, OPEN, DONE }

/**
 * What the tasks screen sends to and reads from `carmen_app_list_tasks` and
 * `carmen_app_set_task_status`. The functions check membership in the app's organization and
 * keep to the user's own tasks in it (created by them or on their staff rows), whichever
 * organization the website has open.
 */
object TaskList {
    private const val LIMIT = 200

    fun listBody(tenantId: String, filter: TaskFilter, today: LocalDate): JSONObject = JSONObject()
        .put("p_tenant_id", tenantId)
        .put("p_filter", filter.name.lowercase())
        .put("p_today", today.toString())
        .put("p_limit", LIMIT)

    fun statusBody(tenantId: String, taskId: String, done: Boolean): JSONObject = JSONObject()
        .put("p_tenant_id", tenantId)
        .put("p_task_id", taskId)
        .put("p_status", if (done) "done" else "open")

    fun parse(rows: JSONArray): List<AppTask> = (0 until rows.length()).mapNotNull { index ->
        val row = rows.optJSONObject(index) ?: return@mapNotNull null
        AppTask(
            id = row.text("id") ?: return@mapNotNull null,
            title = row.text("title").orEmpty(),
            done = row.text("status") == "done",
            dueDate = row.text("due_date")?.let { runCatching { LocalDate.parse(it.take(10)) }.getOrNull() },
            dueTime = row.text("due_time")?.take(5),
            clientName = row.text("client_name"),
        )
    }

    /** Where a task sits on the screen: late, today, later, or with no date. */
    enum class Group { LATE, TODAY, LATER, UNDATED, DONE }

    fun groupOf(task: AppTask, today: LocalDate): Group = when {
        task.done -> Group.DONE
        task.dueDate == null -> Group.UNDATED
        task.dueDate.isBefore(today) -> Group.LATE
        task.dueDate == today -> Group.TODAY
        else -> Group.LATER
    }

    /** The tasks under their groups, in the screen's order; empty groups are left out. */
    fun grouped(tasks: List<AppTask>, today: LocalDate): List<Pair<Group, List<AppTask>>> =
        tasks.groupBy { groupOf(it, today) }.toList().sortedBy { it.first.ordinal }
}
