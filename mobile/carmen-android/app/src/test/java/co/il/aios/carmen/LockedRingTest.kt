package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Test

class LockedRingTest {
    private val ring = LockedRing(1_000, 5_000L, ReminderSound.HARP)

    @Test
    fun `a ring is kept with its time and sound and nothing else`() {
        val stored = LockedRing.write(listOf(ring))
        assertEquals(setOf("id", "at", "sound"), org.json.JSONArray(stored).getJSONObject(0).keys().asSequence().toSet())
        assertEquals(listOf(ring), LockedRing.parse(stored))
    }

    @Test
    fun `an unknown sound rings with the phone's own, and an unreadable list is empty`() {
        assertEquals(
            listOf(ring.copy(sound = ReminderSound.PHONE)),
            LockedRing.parse("""[{"id":1000,"at":5000,"sound":"new_one"}]"""),
        )
        assertEquals(emptyList<LockedRing>(), LockedRing.parse("not a list"))
        assertEquals(emptyList<LockedRing>(), LockedRing.parse(null))
    }

    @Test
    fun `a ring that rang before the unlock doesn't ring again after another restart`() {
        val other = ring.copy(id = 1_001)
        assertEquals(listOf(other), LockedRing.waiting(listOf(ring, other), rang = setOf("1000")))
    }
}
