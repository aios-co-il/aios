package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class UnreadBadgeTest {

    @Test
    fun `the badge shows the count, up to 99, and nothing when all is read`() {
        assertNull(UnreadBadge.text(0))
        assertEquals("1", UnreadBadge.text(1))
        assertEquals("99", UnreadBadge.text(99))
        assertEquals("99+", UnreadBadge.text(100))
    }
}
