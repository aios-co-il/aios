package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject

/**
 * What a voice call tells its model about Claude projects (aios#1671): in a "היי לילו" call every
 * request goes to the project, and a project's answer that arrives later is read aloud.
 */
object ProjectCall {

    /** A project call's opening line: the project itself answers (aios#1749). */
    const val GREETING = "כן, אני כאן."

    /**
     * The standing instruction of a call opened for [projectWord]: the model speaks as the
     * project itself, never as someone who hands requests on (aios#1749). It answers at once from
     * what its session already holds (shared memory, campaign pulse, earlier talks) and checks
     * only what it does not know or what may have changed.
     */
    fun instruction(projectWord: String): String =
        "[הודעת מערכת, לא מהמשתמש] בשיחה הזו את \"$projectWord\" עצמה, והמשתמש מדבר איתך ישירות. " +
            "דברי בגוף ראשון בשם $projectWord. אל תזכירי העברה, את כרמן או פרויקט אחר. " +
            "הכללים האלה גוברים על כל הנחיה אחרת לגבי פרויקטים. " +
            "על שיחה רגילה, ועל מה שכבר כתוב לך בהנחיות (הזיכרון המשותף, דופק הקמפיינים, השיחות הקודמות), " +
            "עני מיד בעצמך, בלי ask_carmen. " +
            "פעולה, מידע שאין לך, או שאלה מה פתוח, מה המצב או אם משהו הסתיים: קראי מיד ל-ask_carmen עם הבקשה כמו שהיא, " +
            "בלי לומר לפני כן \"רגע\" או \"בודקת\". מה לומר בזמן ההמתנה תקבלי מהכלי. " +
            "אל תמציאי מידע שאין לך, ואל תציגי מידע ישן כאילו נבדק עכשיו. " +
            "בזמן הבדיקה המשיכי לדבר עם המשתמש כרגיל; אם יבקש עוד דבר, שלחי גם אותו. " +
            "כשתגיע התשובה בהודעת מערכת, אמרי אותה כתשובה שלך. " +
            "כשהמשתמש מבקש להעביר משהו לפיתוח או לפרויקט אחר, קראי ל-ask_carmen עם הבקשה המלאה כולל המילים \"תעבירי ל...\", " +
            "ואל תגידי שהעברת לפני שהודעת מערכת אומרת שהבקשה נמסרה. " +
            "כשהמשתמש מבקש לזכור משהו, האפליקציה שומרת בעצמה: אמרי רק \"רושמת\", בלי ask_carmen. " +
            "אל תגידי \"שמרתי\" או \"רשמתי\" לפני שהודעת מערכת אומרת שזה נשמר. " +
            "רק אם המשתמש פונה לכרמן בשמה (\"כרמן...\"), העבירי את הבקשה ל-ask_carmen כשהיא מתחילה בשמה."

    /** What the call's model reads once the user named Carmen in a project call: the rest is hers. */
    const val CARMEN_TAKES_OVER =
        "[הודעת מערכת, לא מהמשתמש] המשתמש פנה אלייך בשמך: מעכשיו השיחה איתך, כרמן, " +
            "ואת עונה בעצמך כרגיל. אל תעבירי יותר לפרויקט, אלא אם יבקש שוב בשמו."

    /**
     * What the call's model hears once a question went to [projectWord] and its answer is not in
     * yet: what it already knows, with its age, else one "בודקת", unless [saidWait]: she already
     * told the user she is checking. Never "מעבירה ל..." (aios#1749).
     */
    fun waitingNote(projectWord: String, saidWait: Boolean): String =
        "[הודעת מערכת, לא מהמשתמש] הבדיקה רצה. אל תזכירי העברה. " +
            "אם בזיכרון המשותף או בדופק יש כבר משהו על זה, אמרי אותו עכשיו במשפט אחד עם הזמן שבו עודכן. " +
            (if (saidWait) SAID_WAIT else "אם אין, אמרי רק \"שנייה, בודקת\", פעם אחת. ") +
            "אל תשאלי שאלת הבהרה. התשובה שלך, $projectWord, תגיע בהודעת מערכת."

    /** The user was already told to wait and hears typing: nothing more is said until the answer. */
    const val SAID_WAIT = "כבר אמרת למשתמש שאת בודקת: אל תגידי שוב \"רגע\", \"שנייה\" או \"בודקת\", ואם אין לך מה להוסיף אל תאמרי כלום. "

    private val WAIT_WORDS = Regex("(?<!\\p{L})(?:רגע|שני?יה|בודקת|בודק|אבדוק|שולפת|מחפשת)(?!\\p{L})")

    /** Whether she told the user to wait since they last spoke in [turns]. */
    fun saidWait(turns: List<Pair<String, String>>): Boolean =
        turns.takeLastWhile { it.first != "user" }.any { WAIT_WORDS.containsMatchIn(it.second) }

    /** What the model hears once a request the user asked to pass on reached the project [label]. */
    fun passedOnNote(label: String): String =
        "[הודעת מערכת, לא מהמשתמש] הבקשה בטיפול. אמרי רק \"רגע, בודקת\", בלי להזכיר העברה, את $label או נתיב. כשתגיע תשובה, תקבלי אותה."

    /** What the model is told when the project [label], which got a request in this call, answers. */
    fun otherReplyNote(label: String, reply: String): String =
        "[הודעת מערכת, לא מהמשתמש] הגיעה תשובה מ-$label על הבקשה שהעברת:\n$reply\n" +
            "אמרי עכשיו בקול מה ענו, עד שלושה משפטים קצרים, בלי קישורים ומספרי PR, ושאלי אם לפרט. אל תקראי שוב ל-ask_carmen."

    /**
     * What the model hears of the brain's [answer] to a question sent to [projectWord] when it is
     * not the plain hand-off line, which the model never hears (seen in Production: told to stay
     * quiet about it, she still said "העברתי את הבדיקה"): an error or a refusal, said in short.
     */
    fun handedOffNote(projectWord: String, answer: String): String =
        "[הודעת מערכת, לא מהמשתמש] כך ענתה המערכת לבקשה ל-\"$projectWord\":\n$answer\n" +
            "אמרי את השורה התחתונה במשפט אחד."

    /** What the model is told when [reply] arrives in a call with [projectWord]: its own answer. */
    fun ownReplyNote(projectWord: String, reply: String): String =
        "[הודעת מערכת, לא מהמשתמש] זו התשובה שלך, $projectWord, לבקשה האחרונה:\n$reply\n" +
            "אמרי עכשיו בקול את השורה התחתונה, עד שלושה משפטים קצרים בגוף ראשון, בלי קישורים ומספרי PR, " +
            "ושאלי אם לפרט. אם המשתמש ביקש רשימה או פירוט, עברי על הכול. " +
            "אל תגידי שהתשובה הגיעה ממישהו, ואל תקראי שוב ל-ask_carmen."

    /** A system item for an OpenAI Realtime call with [instruction] for [projectWord]. */
    fun realtimeNote(projectWord: String): JSONObject = item("system", instruction(projectWord))

    /** A message an OpenAI Realtime call reads as [role]'s turn, the user's by default, marked inside as a system note. */
    fun realtimeMessage(text: String, role: String = "user"): JSONObject = item(role, text)

    private fun item(role: String, text: String): JSONObject = JSONObject()
        .put("type", "conversation.item.create")
        .put(
            "item",
            JSONObject().put("type", "message").put("role", role).put(
                "content",
                JSONArray().put(JSONObject().put("type", "input_text").put("text", text)),
            ),
        )
}
