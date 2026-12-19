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

/** Who "my tasks" means, as on the web board's "mine and assigned by me" queue. */
data class TaskOwner(val userId: String, val campaignerIds: Set<String>, val salesPersonId: String?)

/**
 * The tasks screen's reads and writes (`tasks`), as the signed-in user so row-level security
 * applies, and always narrowed to the app's organization by an explicit `tenant_id`. RLS follows
 * the website's organization, so another one reads empty until aios#1955.
 */
object TaskList {
    /** How far back the "done" chip looks. */
    const val DONE_DAYS = 14L
    const val LIMIT = 200

    private const val COLUMNS = "id,title,status,due_date,due_time,clients(name)"

    /** The profile columns that link the user to their staff rows. */
    fun ownerQuery(userId: String): String = "profiles?id=eq.$userId&select=campaigner_id,sales_person_id"

    fun owner(userId: String, profile: JSONArray, rpcCampaignerId: String?): TaskOwner {
        val row = profile.optJSONObject(0) ?: JSONObject()
        val campaignerIds = setOfNotNull(row.text("campaigner_id"), rpcCampaignerId?.trim('"')?.takeIf { it.isNotBlank() && it != "null" })
        return TaskOwner(userId, campaignerIds, row.text("sales_person_id"))
    }

    /** The REST query for [filter]: the owner's tasks in [tenantId], soonest first. */
    fun query(tenantId: String, owner: TaskOwner, filter: TaskFilter, today: LocalDate): String {
        val mine = buildList {
            owner.campaignerIds.forEach { add("campaigner_id.eq.$it") }
            owner.salesPersonId?.let { add("sales_person_id.eq.$it") }
            add("created_by.eq.${owner.userId}")
        }.joinToString(",")
        val narrow = when (filter) {
            TaskFilter.TODAY -> "status=neq.done&due_date=lte.$today&order=due_date.asc,due_time.asc.nullslast"
            TaskFilter.OPEN -> "status=neq.done&order=due_date.asc.nullslast,due_time.asc.nullslast"
            TaskFilter.DONE -> "status=eq.done&updated_at=gte.${today.minusDays(DONE_DAYS)}&order=updated_at.desc"
        }
        return "tasks?tenant_id=eq.$tenantId&or=($mine)&$narrow&select=$COLUMNS&limit=$LIMIT"
    }

    /** The PATCH query that marks one task done or open again, in [tenantId] only. */
    fun updateQuery(tenantId: String, taskId: String): String = "tasks?id=eq.$taskId&tenant_id=eq.$tenantId"

    fun statusBody(done: Boolean): JSONObject = JSONObject().put("status", if (done) "done" else "open")

    fun parse(rows: JSONArray): List<AppTask> = (0 until rows.length()).mapNotNull { index ->
        val row = rows.optJSONObject(index) ?: return@mapNotNull null
        AppTask(
            id = row.text("id") ?: return@mapNotNull null,
            title = row.text("title").orEmpty(),
            done = row.text("status") == "done",
            dueDate = row.text("due_date")?.let { runCatching { LocalDate.parse(it.take(10)) }.getOrNull() },
            dueTime = row.text("due_time")?.take(5),
            clientName = row.optJSONObject("clients")?.text("name"),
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

    private fun JSONObject.text(key: String): String? = if (isNull(key)) null else optString(key).takeIf { it.isNotEmpty() }
}
