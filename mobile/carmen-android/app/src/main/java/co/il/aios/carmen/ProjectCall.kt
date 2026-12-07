package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject

/**
 * What a voice call tells its model about Claude projects (aios#1671): in a "היי לילו" call every
 * request goes to the project, and a project's answer that arrives later is read aloud.
 */
object ProjectCall {

    /** The standing instruction of a call opened for [projectWord]. */
    fun instruction(projectWord: String): String =
        "[הודעת מערכת, לא מהמשתמש] בשיחה הזו המשתמש מדבר עם הפרויקט \"$projectWord\". " +
            "העבירי כל בקשה שלו כמו שהיא ל-ask_carmen, ואמרי במשפט קצר שהעברת. " +
            "כשתגיע תשובה מהפרויקט, תקבלי אותה בהודעת מערכת ותקריאי אותה."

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
