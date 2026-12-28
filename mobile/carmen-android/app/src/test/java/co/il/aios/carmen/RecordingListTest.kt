package co.il.aios.carmen

import org.json.JSONArray
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Test
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.time.Instant

class RecordingListTest {

    private val now = Instant.parse("2026-12-23T14:00:00Z")

    @Test
    fun `every request names the app's organization`() {
        val create = RecordingList.createBody("org-a", "org-a/app/u/1.m4a", "  צוות ")

        assertEquals("org-a", create.getString("p_tenant_id"))
        assertEquals("org-a/app/u/1.m4a", create.getString("p_file_path"))
        assertEquals("צוות", create.getString("p_topic"))
        assertEquals("org-a", RecordingList.listBody("org-a").getString("p_tenant_id"))
        val transcript = RecordingList.transcriptBody("org-a", "r1")
        assertEquals("org-a", transcript.getString("p_tenant_id"))
        assertEquals("r1", transcript.getString("p_recording_id"))
    }

    @Test
    fun `a file is stored in the user's own app folder with a safe extension`() {
        fun path(name: String, type: String) = RecordingList.storagePath("org-a", "user-1", name, type, 5)

        assertEquals("org-a/app/user-1/5.opus", path("PTT-1.OPUS", "audio/ogg"))
        assertEquals("org-a/app/user-1/5.mp3", path("בלי סיומת", "audio/mpeg"))
        assertEquals("org-a/app/user-1/5.m4a", path("x.../../etc", "audio/unknown"))
    }

    @Test
    fun `the type comes from the other app or else from the name`() {
        assertEquals("audio/ogg", RecordingList.contentType("audio/ogg; codecs=opus", "a"))
        assertEquals("audio/mp4", RecordingList.contentType("application/octet-stream", "call.m4a"))
        assertEquals("video/mp4", RecordingList.contentType("video/*", "zoom.mp4"))
        assertNull(RecordingList.contentType("application/pdf", "report.pdf"))
        assertNull(RecordingList.contentType(null, "report"))
    }

    @Test
    fun `rows show whether the transcript is on its way, ready or failed`() {
        fun row(id: String, status: String?, updated: String, ready: Boolean = false) =
            """{"id":"$id","topic":"t","created_at":"2026-12-23T13:00:00+00:00","updated_at":"$updated",
                "transcription_status":${status?.let { "\"$it\"" }},"has_transcript":$ready}"""
        val recent = "2026-12-23T13:58:00.123456+00:00"
        val old = "2026-12-23T13:30:00+00:00"

        val states = RecordingList.parse(
            JSONArray(
                listOf(
                    row("a", "processing", recent),
                    row("b", null, recent),
                    row("c", "completed", old, ready = true),
                    row("d", "failed", recent),
                    row("e", "processing", old),
                    row("f", null, old),
                    row("g", "completed", recent),
                    """{"topic":"no id"}""",
                ).joinToString(",", "[", "]"),
            ),
            now,
        ).associate { it.id to it.state.name }

        assertEquals(
            mapOf(
                "a" to "TRANSCRIBING", "b" to "TRANSCRIBING", "c" to "READY",
                "d" to "FAILED", "e" to "FAILED", "f" to "FAILED", "g" to "FAILED",
            ),
            states,
        )
    }

    @Test
    fun `a row carries its assignment and files, and an older server's row has none`() {
        fun row(extra: String) = RecordingList.parse(
            JSONArray("""[{"id":"a","topic":"t","created_at":"2026-12-23T13:00:00+00:00"$extra}]"""),
            now,
        ).single()

        val assigned = row(""","assigned_kind":"lead","assigned_name":"דנה","file_paths":["org/app/u/1.m4a"]""")
        assertEquals(RecordingAssignment(TargetKind.LEAD, "דנה"), assigned.assignment)
        assertEquals(listOf("org/app/u/1.m4a"), assigned.filePaths)
        val hidden = row(""","assigned_kind":"client","assigned_name":null""")
        assertEquals(RecordingAssignment(TargetKind.CLIENT, null), hidden.assignment)
        val older = row("")
        assertNull(older.assignment)
        assertEquals(emptyList<String>(), older.filePaths)
    }

    @Test
    fun `a function's bare value reads as text`() {
        assertEquals("שורה\nשנייה", RecordingList.parseText("\"שורה\\nשנייה\""))
        assertNull(RecordingList.parseText("null"))
        assertThrows(java.io.IOException::class.java) { RecordingList.parseId("null") }
    }

    @Test
    fun `a copy stops at the size limit`() {
        val out = ByteArrayOutputStream()
        RecordingList.copyUpTo(3, ByteArrayInputStream(byteArrayOf(1, 2, 3)), out)
        assertArrayEquals(byteArrayOf(1, 2, 3), out.toByteArray())

        val refused = assertThrows(PickRefused::class.java) {
            RecordingList.copyUpTo(3, ByteArrayInputStream(ByteArray(4)), ByteArrayOutputStream())
        }
        assertEquals(PickRefusal.TOO_LARGE, refused.reason)
    }
}
