package co.il.aios.carmen

import android.content.Intent
import co.il.aios.carmen.CallTranscriptRefused.Reason
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class CallTranscriptTest {
    private fun refusal(code: Int, answer: String) =
        assertThrows(CallTranscriptRefused::class.java) { CallTranscript.parse(code, answer) }

    @Test
    fun `the text of a good answer is taken`() {
        assertEquals("[00:00] דובר 1: שלום", CallTranscript.parse(200, """{"text":"[00:00] דובר 1: שלום\n"}"""))
    }

    @Test
    fun `an answer without text is a failure, never an empty transcript`() {
        for ((code, answer) in listOf(200 to """{"text":""}""", 200 to """{"text":null}""", 502 to """{"error":"transcription_failed"}""", 504 to "<html>")) {
            assertEquals(Reason.FAILED, refusal(code, answer).reason)
        }
    }

    @Test
    fun `a used up day and a missing key are told apart`() {
        assertEquals(Reason.DAILY_LIMIT, refusal(429, """{"error":"daily_limit_reached"}""").reason)
        val missing = refusal(403, """{"error":"org_key_missing","message":"חסר מפתח"}""")
        assertEquals(Reason.MISSING_KEY, missing.reason)
        assertEquals("חסר מפתח", missing.serverText)
    }

    @Test
    fun `asking again for a call replaces the request of its open screen`() {
        assertNotEquals(0, CallTranscriptActivity.OPEN_FLAGS and Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }

    @Test
    fun `a call's file is named apart from the recordings the user keeps`() {
        assertEquals(
            "t1/app/u1/call-5.m4a",
            RecordingList.storagePath("t1", "u1", "Call Dana.m4a", "audio/mp4", 5, CallTranscript.FILE_PREFIX),
        )
    }
}
