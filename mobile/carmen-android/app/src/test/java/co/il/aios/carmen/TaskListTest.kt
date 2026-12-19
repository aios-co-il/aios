package co.il.aios.carmen

import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate

class TaskListTest {

    private val today = LocalDate.of(2026, 12, 12)
    private val owner = TaskOwner("user-1", setOf("camp-1"), "sales-1")

    @Test
    fun `every read is narrowed to the app's organization and the user's tasks`() {
        TaskFilter.entries.forEach { filter ->
            val query = TaskList.query("org-a", owner, filter, today)
            assertTrue(query, query.startsWith("tasks?tenant_id=eq.org-a&"))
            assertTrue(query, "or=(campaigner_id.eq.camp-1,sales_person_id.eq.sales-1,created_by.eq.user-1)" in query)
        }
    }

    @Test
    fun `today reads open tasks due by today, done reads the last two weeks`() {
        assertTrue("status=neq.done&due_date=lte.2026-12-12" in TaskList.query("org-a", owner, TaskFilter.TODAY, today))
        assertTrue("status=eq.done&updated_at=gte.2026-11-28" in TaskList.query("org-a", owner, TaskFilter.DONE, today))
    }

    @Test
    fun `an update names the task and the organization`() {
        assertEquals("tasks?id=eq.t1&tenant_id=eq.org-a", TaskList.updateQuery("org-a", "t1"))
        assertEquals("done", TaskList.statusBody(true).getString("status"))
        assertEquals("open", TaskList.statusBody(false).getString("status"))
    }

    @Test
    fun `the owner joins the profile's and the function's campaigner`() {
        val profile = JSONArray("""[{"campaigner_id":"camp-1","sales_person_id":null}]""")
        assertEquals(TaskOwner("user-1", setOf("camp-1", "camp-2"), null), TaskList.owner("user-1", profile, "\"camp-2\""))
        assertEquals(TaskOwner("user-1", emptySet(), null), TaskList.owner("user-1", JSONArray(), "null"))
    }

    @Test
    fun `rows parse and fall into late, today, later and undated`() {
        val tasks = TaskList.parse(
            JSONArray(
                """[{"id":"a","title":"מאוחר","status":"open","due_date":"2026-12-10","due_time":null,"clients":{"name":"פסגות"}},
                   {"id":"b","title":"היום","status":"in_progress","due_date":"2026-12-12","due_time":"10:00:00","clients":null},
                   {"id":"c","title":"בלי","status":"open","due_date":null,"due_time":null,"clients":null},
                   {"id":"d","title":"אחר כך","status":"open","due_date":"2026-12-20","due_time":null,"clients":null},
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
