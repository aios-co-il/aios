package co.il.aios.carmen

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** "תזכרי" is saved by the app itself: she answered "רשמתי" in Production and nothing was kept. */
class SpokenRememberTest {

    @Test
    fun `a request to remember is kept in the user's words`() {
        for (asked in listOf(
            "תשימי לך בזיכרון של הפרויקט לילו שכשאני שואל על משימות את בודקת גם במערכת",
            "תזכרי שאורי זה אורי ולא אוריה",
            "אז תרשמי לעצמך שהוא מקבל הודעות מהקו שלו",
            "ותשמרי בזיכרון שהפגישה עברה ליום שלישי",
            "תזכרי שלא מתקשרים ללקוח בערב",
        )) {
            assertEquals(asked, asked, SpokenRemember.words(" $asked ", emptyList()))
        }
    }

    @Test
    fun `other requests are not`() {
        for (other in listOf(
            "תרשמי ביומן פגישה למחר בשעה אחת",
            "תזכירי לי מחר להתקשר לאורי",
            "את זוכרת איך קוראים לו?",
            "תשימי לב שהוא לא ענה",
            "מה יש לך בזיכרון?",
            "אל תזכרי את זה",
            "ואל תזכרי את זה",
            "אל תשמרי בזיכרון את מה שאמרתי עכשיו",
        )) {
            assertNull(other, SpokenRemember.words(other, emptyList()))
        }
    }

    @Test
    fun `remember this takes along what was just said`() {
        val turns = listOf("assistant" to "שלום", "user" to "אורי רוצה עוד לידים", "assistant" to "הבנתי", "user" to "תזכרי את זה")
        assertEquals(
            "תזכרי את זה\n(על מה שנאמר לפני כן) המשתמש: אורי רוצה עוד לידים\nאת: הבנתי",
            SpokenRemember.words("תזכרי את זה", turns),
        )
    }

    @Test
    fun `she speaks of the save only when it failed`() {
        val saved = SharedMemory.noteFor(JSONObject("""{"saved":true}"""))!!
        assertFalse(saved.spoken)

        val failed = SharedMemory.noteFor(JSONObject("""{"saved":false,"reason":"failed"}"""))!!
        assertTrue(failed.spoken)
        assertTrue(failed.text.contains("נכשלה"))
        assertTrue(SharedMemory.noteFor(JSONObject())!!.spoken)

        assertNull(SharedMemory.noteFor(JSONObject("""{"saved":false,"reason":"no_projects"}""")))
    }
}
