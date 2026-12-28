package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Test

class LiveDictationPreviewTest {
    @Test
    fun joinsHeardWordsWithTheWordsStillBeingRecognized() {
        assertEquals("שלום לילו", LiveDictationPreview.joined("שלום", "לילו"))
        assertEquals("שלום", LiveDictationPreview.joined("שלום", ""))
        assertEquals("לילו", LiveDictationPreview.joined(" ", "לילו"))
    }
}
