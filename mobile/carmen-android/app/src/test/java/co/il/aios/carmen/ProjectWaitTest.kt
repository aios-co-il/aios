package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** A call waits for a project's answer without ending, and stops waiting for one that never comes. */
class ProjectWaitTest {
    private var now = 0L
    private val wait = ProjectWait { now }

    @Test
    fun `each answer closes one request`() {
        wait.sent()
        wait.sent()
        wait.answered()
        assertTrue(wait.isWaiting())
        wait.answered()
        assertFalse(wait.isWaiting())
    }

    @Test
    fun `answers are checked more often while waiting`() {
        assertEquals(ProjectReplies.POLL_MS, wait.pollMs())
        wait.sent()
        assertEquals(ProjectWait.WAITING_POLL_MS, wait.pollMs())
    }

    @Test
    fun `a request with no answer stops counting`() {
        wait.sent()
        now = ProjectWait.MAX_WAIT_MS
        assertFalse(wait.isWaiting())
    }

    @Test
    fun `an answer nobody waits for changes nothing`() {
        wait.answered()
        assertFalse(wait.isWaiting())
    }
}
