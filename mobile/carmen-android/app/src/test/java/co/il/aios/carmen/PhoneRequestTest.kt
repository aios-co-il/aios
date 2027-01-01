package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PhoneRequestTest {
    private val id = "0b0e7c1e-6f0a-4b6e-9a51-2f6f3c1d8e11"

    private fun row(tool: String, arguments: JSONObject) = JSONObject()
        .put("id", id).put("tool", tool).put("arguments", arguments).put("asked_at", 1_000L).put("expires_at", 3_601_000L)

    private fun waiting(vararg rows: JSONObject) =
        PhoneRequestWire.parseOpen(JSONObject().put("requests", JSONArray(rows.toList())).toString())

    @Test
    fun readsWhatWasAsked() {
        val request = waiting(row("open_app", JSONObject().put("app_name", " Waze "))).single()
        assertEquals("Waze", PhoneRequestWire.appName(request))
        assertEquals("$id:1000", request.ask)
        assertEquals(3_601_000L, request.expiresAt)
    }

    @Test
    fun skipsWhateverIsNotOnThePhonesOwnList() {
        val refused = listOf(
            row("call_phone", JSONObject().put("phone_number", "0501234567").put("user_confirmed", true)),
            row("find_contact", JSONObject().put("query", "דנה")),
            row("share_call_recording", JSONObject()),
            row("open_app", JSONObject()),
            row("media_control", JSONObject().put("action", "record")),
            row("tidy_phone", JSONObject().put("what", "everything")),
        )
        assertTrue(waiting(*refused.toTypedArray()).isEmpty())
    }

    @Test
    fun reportsEachKindOfTidyingByItself() {
        // The same names as the server's needs (run-ai-agent/executors/phone-request-actions.ts).
        val tidying = listOf("contacts", "photos", "videos", "files", "call_recordings")
        assertEquals(listOf("open_app", "turn_on_gps", "media_control") + tidying.map { "tidy_phone:$it" }, PhoneRequestWire.TOOLS)
        tidying.forEach { assertEquals(1, waiting(row("tidy_phone", JSONObject().put("what", it))).size) }
    }

    @Test
    fun onlyAClearYesRuns() {
        assertEquals(TakenRequest.TAKEN, PhoneRequestWire.parseTake("""{"status":"taken","tool":"open_app","arguments":{}}"""))
        assertEquals(TakenRequest.UNSUPPORTED, PhoneRequestWire.parseTake("""{"status":"unsupported"}"""))
        assertEquals(TakenRequest.GONE, PhoneRequestWire.parseTake("""{"status":"gone"}"""))
        assertEquals(TakenRequest.GONE, PhoneRequestWire.parseTake("{}"))
    }

    @Test
    fun announcesEachAskOnce() {
        val first = waiting(row("turn_on_gps", JSONObject())).single()
        val again = first.copy(askedAt = 2_000L)
        assertEquals(RequestNews(listOf(first), setOf(first.ask)), RequestNews.of(listOf(first), emptySet(), null))
        assertEquals(RequestNews(emptyList(), setOf(first.ask)), RequestNews.of(listOf(first), setOf(first.ask), null))
        assertEquals(RequestNews(listOf(again), setOf(again.ask)), RequestNews.of(listOf(again), setOf(first.ask), null))
    }

    @Test
    fun anAskMadeWhileItsScreenIsOpenIsAnnouncedAfterIt() {
        val first = waiting(row("turn_on_gps", JSONObject())).single()
        val again = first.copy(askedAt = 2_000L)
        val whileOpen = RequestNews.of(listOf(again), setOf(first.ask), id)
        assertTrue(whileOpen.fresh.isEmpty())
        assertEquals(listOf(again), RequestNews.of(listOf(again), whileOpen.announced, null).fresh)
    }

    @Test
    fun readsTheIdFromTheLink() {
        assertEquals(id, PhoneRequestWire.idIn("/phone/$id"))
        assertEquals(id, PhoneRequestWire.idIn("/phone/${id.uppercase()}/"))
        assertNull(PhoneRequestWire.idIn("/phone/$id/more"))
        assertNull(PhoneRequestWire.idIn("/phone/1"))
        assertNull(PhoneRequestWire.idIn(null))
    }
}
