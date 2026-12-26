package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Test

class CarmenClipsCropTest {
    @Test
    fun aWiderClipThanTheTileIsCroppedOnTheSidesNotSquashed() {
        val (sx, sy) = CarmenClips.cropScale(viewW = 900, viewH = 1200, videoW = 1080, videoH = 1080)
        assertEquals(1200f / 900f, sx, 0.001f)
        assertEquals(1f, sy, 0.001f)
    }

    @Test
    fun aTallerClipThanTheTileIsCroppedTopAndBottom() {
        val (sx, sy) = CarmenClips.cropScale(viewW = 1000, viewH = 1000, videoW = 720, videoH = 1280)
        assertEquals(1f, sx, 0.001f)
        assertEquals(1280f / 720f, sy, 0.001f)
    }

    @Test
    fun unknownSizesLeaveTheFrameAsItIs() {
        assertEquals(1f to 1f, CarmenClips.cropScale(0, 0, 720, 1280))
    }
}
