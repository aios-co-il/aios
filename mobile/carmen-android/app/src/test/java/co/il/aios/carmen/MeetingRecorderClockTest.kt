package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Test

class MeetingRecorderClockTest {
    @Test
    fun showsMinutesThenHours() {
        assertEquals("0:07", MeetingRecorderService.clock(7))
        assertEquals("12:05", MeetingRecorderService.clock(725))
        assertEquals("1:02:05", MeetingRecorderService.clock(3725))
    }
}
