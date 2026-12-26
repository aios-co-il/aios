package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate

class NewTaskFormTest {

    private val client = RecordingTarget(TargetKind.CLIENT, "c1", "לקוח", null)

    @Test
    fun `a task needs a title and a client`() {
        assertFalse(NewTask("  ", client, null, null).ready)
        assertFalse(NewTask("לבדוק קמפיין", null, null, null).ready)
        assertTrue(NewTask("לבדוק קמפיין", client, null, null).ready)
    }

    @Test
    fun `the request names the organization, client, campaigner and date`() {
        val task = NewTask(" לבדוק קמפיין ", client, TaskCampaigner("p1", "דנה"), LocalDate.of(2026, 12, 30))
        val body = NewTaskForm.createBody("org-a", task)

        assertEquals("org-a", body.getString("p_tenant_id"))
        assertEquals("לבדוק קמפיין", body.getString("p_title"))
        assertEquals("c1", body.getString("p_client_id"))
        assertEquals("p1", body.getString("p_campaigner_id"))
        assertEquals("2026-12-30", body.getString("p_due_date"))
    }

    @Test
    fun `no campaigner and no date are sent as null`() {
        val body = NewTaskForm.createBody("org-a", NewTask("x", client, null, null))

        assertTrue(body.isNull("p_campaigner_id"))
        assertTrue(body.isNull("p_due_date"))
    }

    @Test
    fun `campaigner rows without an id or name are skipped`() {
        val rows = JSONArray()
            .put(JSONObject().put("id", "p1").put("name", "דנה"))
            .put(JSONObject().put("id", "p2"))
            .put(JSONObject().put("name", "בלי מזהה"))

        assertEquals(listOf(TaskCampaigner("p1", "דנה")), NewTaskForm.parseCampaigners(rows))
        assertEquals("t9", NewTaskForm.parseId("\"t9\""))
    }
}
