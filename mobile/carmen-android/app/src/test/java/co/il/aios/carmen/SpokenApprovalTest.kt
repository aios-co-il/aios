package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Test

class SpokenApprovalTest {
    @Test
    fun `a short yes approves`() {
        for (yes in listOf("כן, מאשרים. קרמן, מאשרים.", "כן", "יאללה תשלחי", "סבבה", "אוקיי")) {
            assertEquals(yes, SpokenApproval.Answer.YES, SpokenApproval.parse(yes))
        }
    }

    @Test
    fun `a no or a wait drops it`() {
        for (no in listOf("לא", "אל תשלחי", "רגע, תחכי", "כן... לא, תבטלי")) {
            assertEquals(no, SpokenApproval.Answer.NO, SpokenApproval.parse(no))
        }
    }

    @Test
    fun `a change or a long sentence is left to Carmen`() {
        assertEquals(SpokenApproval.Answer.NONE, SpokenApproval.parse("כן אבל תשני את הנוסח"))
        assertEquals(SpokenApproval.Answer.NONE, SpokenApproval.parse("כן תוסיפי בסוף שאני מתקשר מחר בבוקר"))
        assertEquals(
            SpokenApproval.Answer.NONE,
            SpokenApproval.parse("כן אני חושב שזה בסדר בגדול אבל בוא נחשוב על זה עוד קצת"),
        )
        assertEquals(SpokenApproval.Answer.NONE, SpokenApproval.parse("מה השעה"))
    }

    @Test
    fun `calling off a running check is recognised`() {
        for (cancel in listOf("תבטלי את זה", "עזבי, שיניתי את דעתי", "לא צריך כבר", "עצרי")) {
            assertEquals(cancel, true, SpokenCancel.matches(cancel))
        }
        for (other in listOf("כן", "מה המצב של פסגות", "לא, התכוונתי לאקו")) {
            assertEquals(other, false, SpokenCancel.matches(other))
        }
    }

    @Test
    fun `a goodbye ends the call and a question about finishing does not`() {
        for (goodbye in listOf("סיימנו, קאמון, סיימנו.", "תודה רבה, ביי", "להתראות לילו", "לילו, סיימנו", "זומי סיימנו.", "תסגרי את השיחה", "אוקיי, אז סיימנו להיום", "אמרתי סיימנו, תפסיקי", "אממ, לא, זהו, אה, סיימנו. את יכולה לנתק עכשיו?", "לא, סיימנו")) {
            assertEquals(goodbye, true, SpokenGoodbye.matches(goodbye))
        }
        for (other in listOf("סיימנו עם פסגות?", "תודה רבה", "ביי הקמפיין", "כן", "...", "סיימנו עם זה?", "תפסיקי", "לא סיימנו", "אל תנתקי")) {
            assertEquals(other, false, SpokenGoodbye.matches(other))
        }
    }

    @Test
    fun `ending the listening also turns the wake word off, a goodbye only ends the call`() {
        for (off in listOf("סיים האזנה", "סיים ההאזנה.", "לילו, סיימי את ההאזנה", "זומי תפסיק להקשיב", "תכבי את ההאזנה בבקשה", "לא, סיים האזנה")) {
            assertEquals(off, SpokenEnd.LISTENING_OFF, SpokenEnd.reason(off))
        }
        assertEquals(SpokenEnd.GOODBYE, SpokenEnd.reason("זומי, סיימנו"))
        for (other in listOf("אל תפסיקי להקשיב", "לא לסיים האזנה", "סיים את ההאזנה להקלטה של פסגות", "האזנה", "תפסיקי", "איך מסיימים האזנה?")) {
            assertEquals(other, null, SpokenEnd.reason(other))
        }
    }
}
