package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.IOException

class TypingSuggestionTest {

    @Test
    fun `asks about a sentence, not a word in the making or a pasted document`() {
        assertFalse(TypingSuggestion.isWorthAsking("שלחי  "))
        assertTrue(TypingSuggestion.isWorthAsking("שלחי את הדוך"))
        assertFalse(TypingSuggestion.isWorthAsking("א".repeat(1_001)))
    }

    @Test
    fun `asks in the app's organization`() {
        val body = TypingSuggestion.requestBody("org-1", "שלחי את הדוך")
        assertEquals("org-1", body.getString("tenant_id"))
        assertEquals("שלחי את הדוך", body.getString("text"))
    }

    @Test
    fun `reads the fixed text`() {
        val answer = TypingSuggestion.parse("org-1", """{"enabled":true,"suggestion":"שלחי את הדוח"}""")
        assertEquals(TypingSuggestion.Answer("org-1", enabled = true, suggestion = "שלחי את הדוח"), answer)
    }

    @Test
    fun `a text with nothing to fix has no suggestion`() {
        assertNull(TypingSuggestion.parse("org-1", """{"enabled":true,"suggestion":null}""").suggestion)
    }

    @Test
    fun `an organization without suggestions is told apart`() {
        assertFalse(TypingSuggestion.parse("org-1", """{"enabled":false,"suggestion":null}""").enabled)
    }

    @Test
    fun `an answer that says neither is an error`() {
        assertThrows(IOException::class.java) { TypingSuggestion.parse("org-1", "{}") }
    }
}
