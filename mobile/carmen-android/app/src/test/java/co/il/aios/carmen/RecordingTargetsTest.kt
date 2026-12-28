package co.il.aios.carmen

import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class RecordingTargetsTest {

    private val lead = RecordingTarget(TargetKind.LEAD, "l1", "דנה", "Acme")

    @Test
    fun `every request names the app's organization and the recording`() {
        val bodies = listOf(
            RecordingTargets.renameBody("org-a", "r1", "  שם חדש "),
            RecordingTargets.deleteBody("org-a", "r1"),
            RecordingTargets.assignBody("org-a", "r1", lead),
        )

        bodies.forEach {
            assertEquals("org-a", it.getString("p_tenant_id"))
            assertEquals("r1", it.getString("p_recording_id"))
        }
        assertEquals("שם חדש", bodies[0].getString("p_topic"))
    }

    @Test
    fun `an assignment names its target and a removed one names none`() {
        val assigned = RecordingTargets.assignBody("org-a", "r1", lead)
        assertEquals("lead", assigned.getString("p_kind"))
        assertEquals("l1", assigned.getString("p_target_id"))

        val removed = RecordingTargets.assignBody("org-a", "r1", null)
        assertFalse(removed.has("p_kind"))
        assertFalse(removed.has("p_target_id"))
    }

    @Test
    fun `a search names the organization, the kind and the text`() {
        val search = RecordingTargets.searchBody("org-a", TargetKind.CLIENT, " דנה ")

        assertEquals("org-a", search.getString("p_tenant_id"))
        assertEquals("client", search.getString("p_kind"))
        assertEquals("דנה", search.getString("p_search"))
    }

    @Test
    fun `found rows show the name with its detail`() {
        val rows = JSONArray(
            """[{"id":"l1","name":"דנה","detail":"Acme"},{"id":"l2","name":"יוסי","detail":null},{"name":"no id"}]""",
        )

        assertEquals(listOf("דנה · Acme", "יוסי"), RecordingTargets.parse(rows, TargetKind.LEAD).map { it.label })
    }

    @Test
    fun `files are removed by their paths`() {
        val body = RecordingTargets.removeFilesBody(listOf("org-a/app/u/1.m4a"))

        assertEquals("""{"prefixes":["org-a/app/u/1.m4a"]}""", body.toString().replace("\\/", "/"))
    }
}
