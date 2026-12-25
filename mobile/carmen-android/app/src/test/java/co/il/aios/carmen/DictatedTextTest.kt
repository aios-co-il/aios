package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DictatedTextTest {

    @Test
    fun `longer words and then the transcript replace the ones shown`() {
        val dictated = DictatedText("היי, ")
        assertEquals("היי, מה", dictated.withWords("מה", "היי, "))
        assertEquals("היי, מה קורה", dictated.withWords("מה קורה", "היי, מה"))
        assertEquals("היי, מה קורה?", dictated.withWords("מה קורה?", "היי, מה קורה"))
    }

    @Test
    fun `words already sent do not come back`() {
        val dictated = DictatedText("")
        val sent = dictated.withWords("תזכירי לי", "")!!
        assertTrue(dictated.isIntact(sent))
        assertFalse(dictated.isIntact(""))
        assertNull(dictated.withWords("תזכירי לי מחר", ""))
        assertNull(dictated.withWords("תזכירי לי מחר", "הודעה חדשה"))
    }

    @Test
    fun `an edit of the dictated words stays`() {
        val dictated = DictatedText("")
        dictated.withWords("שלום לילה", "")
        assertFalse(dictated.isIntact("שלום לילו"))
        assertNull(dictated.withWords("שלום לילה", "שלום לילו"))
    }

    @Test
    fun `what is typed after the dictated words stays`() {
        val dictated = DictatedText("")
        dictated.withWords("שלום", "")
        assertEquals("שלום לך, תודה", dictated.withWords("שלום לך", "שלום, תודה"))
    }

    @Test
    fun `a message sent before any word shows does not come back with the words`() {
        val dictated = DictatedText("הודעה קודמת")
        assertTrue(dictated.isIntact(""))
        assertEquals("שלום", dictated.withWords("שלום", ""))
    }

    @Test
    fun `words taken back leave what was typed`() {
        val dictated = DictatedText("היי")
        val shown = dictated.withWords("אה", "היי")!!
        assertEquals("היי", dictated.withWords("", shown))
        assertEquals("היי שלום", dictated.withWords("שלום", "היי"))
    }
}
