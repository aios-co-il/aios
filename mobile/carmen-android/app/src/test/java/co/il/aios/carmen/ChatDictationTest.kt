package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test
import java.io.IOException

class ChatDictationTest {

    @Test
    fun `reads the dictated text from the answer`() {
        assertEquals("תזכירי לי מחר", ChatDictation.transcript("""{"text":"  תזכירי לי מחר "}"""))
    }

    @Test
    fun `an answer without text is an error`() {
        assertThrows(IOException::class.java) { ChatDictation.transcript("""{"text":"  "}""") }
        assertThrows(IOException::class.java) { ChatDictation.transcript("""{"error":"Transcription failed"}""") }
    }

    @Test
    fun `dictated text follows what was typed`() {
        assertEquals("שלום", ChatDictation.appended("  ", "שלום"))
        assertEquals("היי כרמן, שלום", ChatDictation.appended("היי כרמן, ", "שלום"))
    }
}
