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
     * project itself, never as someone who hands requests on (aios#1749).
     */
    fun instruction(projectWord: String): String =
        "[הודעת מערכת, לא מהמשתמש] בשיחה הזו את \"$projectWord\" עצמה, והמשתמש מדבר איתך ישירות. " +
            "דברי בגוף ראשון בשם $projectWord. אל תזכירי העברה, את כרמן או פרויקט אחר. " +
            "על כל בקשה: אמרי במילה אחת \"בודקת\" ושלחי אותה כמו שהיא ל-ask_carmen. " +
            "בזמן הבדיקה המשתמש יכול להמשיך לדבר ולבקש עוד דברים; שלחי גם אותם. " +
            "אל תעני בעצמך מידע שלא הגיע בתשובה, גם לא על שאלה קטנה. " +
            "כשתגיע התשובה בהודעת מערכת, אמרי אותה כתשובה שלך. " +
            "רק אם המשתמש פונה לכרמן בשמה (\"כרמן...\"), העבירי את הבקשה ל-ask_carmen כשהיא מתחילה בשמה."

    /** What the call's model reads once the user named Carmen in a project call: the rest is hers. */
    const val CARMEN_TAKES_OVER =
        "[הודעת מערכת, לא מהמשתמש] המשתמש פנה אלייך בשמך: מעכשיו השיחה איתך, כרמן, " +
            "ואת עונה בעצמך כרגיל. אל תעבירי יותר לפרויקט, אלא אם יבקש שוב בשמו."

    /**
     * What the call's model hears once a question went to [projectWord] and its answer is not in
     * yet: one word ("בודקת"), never "מעבירה ל..." (aios#1749).
     */
    fun waitingNote(projectWord: String): String =
        "[הודעת מערכת, לא מהמשתמש] הבדיקה רצה. אם עוד לא אמרת, אמרי במילה אחת \"בודקת\", " +
            "ואפשר להמשיך לדבר בינתיים. אל תזכירי העברה. התשובה שלך, $projectWord, תגיע בהודעת מערכת."

    /**
     * The brain's [answer] to a question sent to [projectWord]: when it only says the request was
     * passed on, the model stays quiet; anything else (an error, a refusal) is said in short.
     */
    fun handedOffNote(projectWord: String, answer: String): String =
        "[הודעת מערכת, לא מהמשתמש] כך ענתה המערכת לבקשה ל-\"$projectWord\":\n$answer\n" +
            "אם זה רק אישור שהבקשה הועברה, אל תגידי כלום: התשובה שלך תגיע בהודעת מערכת. " +
            "אחרת (שגיאה או סירוב), אמרי את השורה התחתונה במשפט אחד."

    /** What the model is told when [reply] arrives in a call with [projectWord]: its own answer. */
    fun ownReplyNote(projectWord: String, reply: String): String =
        "[הודעת מערכת, לא מהמשתמש] זו התשובה שלך, $projectWord, לבקשה האחרונה:\n$reply\n" +
            "אמרי אותה עכשיו בקול כתשובה שלך, בגוף ראשון, בלי לומר שהיא הגיעה ממישהו " +
            "ובלי לקרוא שוב ל-ask_carmen."

    /** A system item for an OpenAI Realtime call with [instruction] for [projectWord]. */
    fun realtimeNote(projectWord: String): JSONObject = item("system", instruction(projectWord))

    /** A message an OpenAI Realtime call reads as the user's turn, marked inside as a system note. */
    fun realtimeMessage(text: String): JSONObject = item("user", text)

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
