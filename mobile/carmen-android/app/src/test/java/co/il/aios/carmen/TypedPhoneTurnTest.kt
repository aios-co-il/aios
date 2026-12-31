package co.il.aios.carmen

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class TypedPhoneTurnTest {
    private val definition = PhoneTools.tool("set_reminder", "תזכורת", JSONObject(), emptyList())

    @Test
    fun `offers the live call's tools and what was already done`() {
        val turn = TypedPhoneTurn(listOf(definition), followUp = true) { _, _ -> PhoneTools.Result("נקבעה") }

        assertTrue(turn.run(listOf(PhoneCall("set_reminder", """{"text":"מים"}"""))))

        val field = turn.requestField()
        assertTrue(field.getBoolean("follow_up"))
        val tool = field.getJSONArray("tools").getJSONObject(0)
        assertEquals("set_reminder", tool.getString("name"))
        assertEquals("object", tool.getJSONObject("parameters").getString("type"))
        assertFalse(tool.has("type"))
        val step = field.getJSONArray("steps").getJSONObject(0)
        assertEquals("""{"text":"מים"}""", step.getString("arguments"))
        assertEquals("נקבעה", step.getString("output"))
    }

    @Test
    fun `is over when the server asks for nothing`() {
        val turn = TypedPhoneTurn(listOf(definition), followUp = false) { _, _ -> error("not asked") }
        assertFalse(turn.run(emptyList()))
        assertNull(turn.interrupted())
    }

    @Test
    fun `dials only once the answer is there`() {
        var dialed = 0
        val turn = TypedPhoneTurn(emptyList(), followUp = false) { _, _ -> PhoneTools.Result("מתקשרת") { dialed++ } }

        turn.run(listOf(PhoneCall("call_phone", "{}")))
        assertEquals(0, dialed)
        turn.finish()
        turn.finish()
        assertEquals(1, dialed)
        assertNotNull(turn.interrupted())
    }

    @Test
    fun `stops at the steps the server reads, and bad arguments are empty ones`() {
        val seen = mutableListOf<String>()
        val turn = TypedPhoneTurn(emptyList(), followUp = false) { _, args -> PhoneTools.Result("ok").also { seen += args.toString() } }

        assertTrue(turn.run(List(TypedPhoneTurn.MAX_STEPS + 3) { PhoneCall("open_app", "{broken") }))
        assertEquals(List(TypedPhoneTurn.MAX_STEPS) { "{}" }, seen)
        assertFalse(turn.run(listOf(PhoneCall("open_app", "{}"))))
    }

    @Test
    fun `reads the server's phone events`() {
        val stream = BrainStream()
        stream.accept("""data: {"type":"phone_calls","calls":[{"name":"open_app","arguments":"{\"app_name\":\"Spotify\"}"}]}""")
        assertEquals(listOf(PhoneCall("open_app", """{"app_name":"Spotify"}""")), stream.phoneCalls)
        assertFalse(stream.phoneAnswered)

        stream.accept("""data: {"type":"phone_answer"}""")
        assertTrue(stream.phoneAnswered)
    }

    @Test
    fun `a request without the phone names none`() {
        val body = CarmenBrain.requestBody("שלום", "t", null, "r", emptyList())
        assertFalse(body.has("phone"))
        val typed = CarmenBrain.requestBody("שלום", "t", null, "r", emptyList(), phone = JSONObject().put("follow_up", false))
        assertTrue(typed.has("phone"))
    }
}
