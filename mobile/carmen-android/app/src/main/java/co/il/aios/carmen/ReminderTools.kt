package co.il.aios.carmen

import android.app.NotificationManager
import android.content.Context
import org.json.JSONObject
import java.time.ZoneId
import java.time.ZonedDateTime

/** The live conversation's tools for reminders that ring on this phone ([PhoneReminders]). */
class ReminderTools(private val context: Context) {

    private val reminders = PhoneReminders(context)

    fun handles(name: String): Boolean = name == SET || name == CANCEL

    /** Realtime function definitions; ElevenLabs keeps the same ones on its agent. */
    fun definitions(): List<JSONObject> = listOf(
        PhoneTools.tool(
            SET,
            "תזכורת שקופצת בטלפון עם צלצול, גם כשהאפליקציה סגורה. תזכורת לפני פגישה: בררי קודם את שעת הפגישה, וחשבי את השעה להזכיר. " +
                "מלאי או minutes_from_now או time. אחרי הקריאה אמרי למשתמש לאיזה יום ושעה התזכורת נקבעה.",
            JSONObject()
                .put("text", prop("string", "מה להזכיר, במשפט קצר"))
                .put("minutes_from_now", prop("integer", "בעוד כמה דקות להזכיר, כשהמשתמש אמר \"בעוד\""))
                .put("time", prop("string", "השעה להזכיר, בפורמט HH:mm"))
                .put("day", prop("string", "today, tomorrow או תאריך yyyy-MM-dd. בלי יום: הפעם הבאה שהשעה מגיעה")),
            listOf("text"),
        ),
        PhoneTools.tool(
            CANCEL,
            "ביטול תזכורת שנקבעה בטלפון. בלי text מחזיר את רשימת התזכורות ולא מבטל כלום.",
            JSONObject().put("text", prop("string", "מילים מתוך התזכורת לביטול. כשכמה מתאימות: השורה המלאה שלה מהרשימה, עם התאריך והשעה")),
            emptyList(),
        ),
    )

    fun run(name: String, args: JSONObject): PhoneTools.Result = PhoneTools.Result(
        runCatching { if (name == SET) set(args) else cancel(args.words("text")) }
            .getOrElse { "התזכורת בטלפון נכשלה: ${it.message.orEmpty().take(120)}" },
    )

    private fun set(args: JSONObject): String {
        val text = args.words("text")
        if (text.isEmpty()) return "לא נאמר מה להזכיר."
        // Made here too, so a channel the user switched off is seen before the reminder is promised.
        Notifications.createChannels(context)
        if (!Notifications.remindersAllowed(context.getSystemService(NotificationManager::class.java))) {
            return "התזכורת לא נקבעה: ההתראות של האפליקציה כבויות. אפשר להדליק בהגדרות הטלפון ← אפליקציות ← ${context.getString(R.string.app_name)} ← התראות."
        }
        val at = ReminderTime.resolve(ZonedDateTime.now(), args.optInt("minutes_from_now"), args.words("day"), args.words("time"))
        return when (at) {
            is ReminderTime.Answer.Unclear -> "התזכורת לא נקבעה. ${at.reason}"
            is ReminderTime.Answer.At -> {
                reminders.add(text, at.time.toInstant().toEpochMilli())
                "התזכורת \"$text\" נקבעה ל-${ReminderTime.spoken(at.time)}."
            }
        }
    }

    private fun cancel(words: String): String {
        val all = reminders.all()
        if (all.isEmpty()) return "אין תזכורות בטלפון."
        val zone = ZoneId.systemDefault()
        val found = if (words.isEmpty()) emptyList() else PhoneReminder.matching(all, words, zone)
        val single = found.singleOrNull()
        if (single != null) {
            reminders.take(single.id) ?: return "התזכורת \"${single.text}\" כבר צלצלה."
            return "התזכורת \"${single.text}\" בוטלה."
        }
        val listed = found.ifEmpty { all }.joinToString("\n") { it.line(zone) }
        return "לא בוטל כלום. התזכורות:\n$listed"
    }

    /** A text argument, empty when the model left it out or sent null. */
    private fun JSONObject.words(key: String): String = if (isNull(key)) "" else optString(key).trim()

    private fun prop(type: String, description: String) = JSONObject().put("type", type).put("description", description)

    private companion object {
        const val SET = "set_reminder"
        const val CANCEL = "cancel_reminder"
    }
}
