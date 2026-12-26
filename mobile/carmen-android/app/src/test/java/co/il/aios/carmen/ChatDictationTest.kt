package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test
import java.io.IOException
import java.nio.ByteBuffer
import java.nio.ByteOrder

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

    @Test
    fun `writes a 16 kHz mono 16-bit WAV header for the sound`() {
        val header = ChatDictation.wavHeader(32_000)
        val read = ByteBuffer.wrap(header).order(ByteOrder.LITTLE_ENDIAN)
        assertEquals(44, header.size)
        assertEquals("RIFF", String(header, 0, 4, Charsets.US_ASCII))
        assertEquals(36 + 32_000, read.getInt(4))
        assertEquals("WAVE", String(header, 8, 4, Charsets.US_ASCII))
        assertEquals(1, read.getShort(22).toInt())
        assertEquals(16_000, read.getInt(24))
        assertEquals(16, read.getShort(34).toInt())
        assertEquals("data", String(header, 36, 4, Charsets.US_ASCII))
        assertEquals(32_000, read.getInt(40))
    }
}
