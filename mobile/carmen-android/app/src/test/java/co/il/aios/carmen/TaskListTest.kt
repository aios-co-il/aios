package co.il.aios.carmen

import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.LocalDate

class TaskListTest {

    private val today = LocalDate.of(2026, 12, 12)

    @Test
    fun `every read names the app's organization, the chip and the phone's day`() {
        val filters = TaskFilter.entries.map { filter ->
            val body = TaskList.listBody("org-a", filter, today)
            assertEquals("org-a", body.getString("p_tenant_id"))
            assertEquals("2026-12-12", body.getString("p_today"))
            body.getString("p_filter")
        }

        assertEquals(listOf("today", "open", "done"), filters)
    }

    @Test
    fun `an update names the task and the organization`() {
        val body = TaskList.statusBody("org-a", "t1", done = true)

        assertEquals("org-a", body.getString("p_tenant_id"))
        assertEquals("t1", body.getString("p_task_id"))
        assertEquals("done", body.getString("p_status"))
        assertEquals("open", TaskList.statusBody("org-a", "t1", done = false).getString("p_status"))
    }

    @Test
    fun `rows parse and fall into late, today, later and undated`() {
        val tasks = TaskList.parse(
            JSONArray(
                """[{"id":"a","title":"מאוחר","status":"open","due_date":"2026-12-10","due_time":null,"client_name":"פסגות"},
                   {"id":"b","title":"היום","status":"in_progress","due_date":"2026-12-12","due_time":"10:00:00","client_name":null},
                   {"id":"c","title":"בלי","status":"open","due_date":null,"due_time":null,"client_name":null},
                   {"id":"d","title":"אחר כך","status":"open","due_date":"2026-12-20","due_time":null,"client_name":null},
                   {"title":"no id"}]""",
            ),
        )

        assertEquals(listOf("a", "b", "c", "d"), tasks.map { it.id })
        assertEquals("פסגות", tasks[0].clientName)
        assertEquals("10:00", tasks[1].dueTime)
        assertEquals(
            listOf(TaskList.Group.LATE, TaskList.Group.TODAY, TaskList.Group.LATER, TaskList.Group.UNDATED),
            TaskList.grouped(tasks, today).map { it.first },
        )
    }
}
