package co.il.aios.carmen

import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ProjectRoutesTest {

    private val rows = JSONArray(
        """[{"id":"r1","trigger_word":"CTO","aliases":null,"label":"CTO","emoji":"🛠️","is_default":false},
           {"id":"r2","trigger_word":"לילו","aliases":["PA","lilo"],"label":"לילו","emoji":null,"is_default":true},
           {"id":"r3","trigger_word":" ","aliases":[],"label":"בלי מילה","emoji":null,"is_default":false}]""",
    )

    @Test
    fun `the read is narrowed to the organization, the user and active chat routes`() {
        val query = ProjectRoutes.query("org-a", "user-1")

        assertTrue(query, query.startsWith("carmen_project_routes?tenant_id=eq.org-a&owner_user_id=eq.user-1&"))
        assertTrue(query, "active=eq.true&purpose=eq.chat" in query)
        assertFalse(query, "*" in query || "secret" in query || "webhook" in query)
    }

    @Test
    fun `the default project comes first and a row without a word is left out`() {
        val routes = ProjectRoutes.parse(rows)

        assertEquals(listOf("r2", "r1"), routes.map { it.id })
        assertEquals(listOf("לילו", "🛠️ CTO"), routes.map { it.title })
    }

    @Test
    fun `a call's word finds its project by the word or an alias`() {
        val lilo = ProjectRoutes.parse(rows).first()

        assertTrue(lilo.answersTo("לילו"))
        assertTrue(lilo.answersTo("pa"))
        assertFalse(lilo.answersTo("CTO"))
    }

    @Test
    fun `the phone's copy reads back the same`() {
        val routes = ProjectRoutes.parse(rows)

        assertEquals(routes, ProjectRoutes.parse(ProjectRoutes.rows(routes)))
    }
}
