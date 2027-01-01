package co.il.aios.carmen

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.time.ZoneId
import java.time.ZonedDateTime

/** The live conversation's tools for reminders that ring on this phone ([PhoneReminders]). */
class ReminderTools(private val context: Context) {

    private val reminders = PhoneReminders(context)

    fun handles(name: String): Boolean = name in listOf(SET, CANCEL, SET_SOUND)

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
                .put("day", prop("string", "today, tomorrow או תאריך yyyy-MM-dd. בלי יום: הפעם הבאה שהשעה מגיעה"))
                .put("kind", kindProp("meeting לתזכורת לפגישה, urgent כשהמשתמש אמר שזה דחוף, אחרת general"))
                .put("sound", soundProp("רק אם המשתמש ביקש צליל מסוים לתזכורת הזו")),
            listOf("text"),
        ),
        PhoneTools.tool(
            CANCEL,
            "ביטול תזכורת שנקבעה בטלפון. בלי text מחזיר את רשימת התזכורות ולא מבטל כלום.",
            JSONObject().put("text", prop("string", "מילים מתוך התזכורת לביטול. כשכמה מתאימות: השורה המלאה שלה מהרשימה, עם התאריך והשעה")),
            emptyList(),
        ),
        PhoneTools.tool(
            SET_SOUND,
            "הצליל הקבוע של סוג תזכורת, מכאן והלאה. לצליל של תזכורת אחת בלבד השתמשי ב-sound של $SET.",
            JSONObject()
                .put("kind", kindProp("סוג התזכורת: general רגילה, meeting פגישה, urgent דחופה"))
                .put("sound", soundProp("הצליל שהמשתמש ביקש")),
            listOf("kind", "sound"),
        ),
    )

    fun run(name: String, args: JSONObject): PhoneTools.Result = PhoneTools.Result(
        runCatching {
            when (name) {
                SET -> set(args)
                SET_SOUND -> setSound(args)
                else -> cancel(args.words("text"))
            }
        }.getOrElse { "התזכורת בטלפון נכשלה: ${it.message.orEmpty().take(120)}" },
    )

    private fun set(args: JSONObject): String {
        val text = args.words("text")
        if (text.isEmpty()) return "לא נאמר מה להזכיר."
        val kind = ReminderKind.of(args.words("kind"))
        val asked = args.words("sound")
        val sound = ReminderSound.named(asked)
        if (asked.isNotEmpty() && sound == null) return "התזכורת לא נקבעה. ${unknownSound(asked)}"
        val rings = sound ?: ReminderSounds.of(context, kind)
        // Seen before the reminder is promised: a sound the user switched off in the phone would not ring.
        if (!Notifications.remindersAllowed(context, rings)) {
            return "התזכורת לא נקבעה: ההתראות של האפליקציה כבויות. אפשר להדליק בהגדרות הטלפון ← אפליקציות ← ${context.getString(R.string.app_name)} ← התראות."
        }
        val at = ReminderTime.resolve(ZonedDateTime.now(), args.optInt("minutes_from_now"), args.words("day"), args.words("time"))
        return when (at) {
            is ReminderTime.Answer.Unclear -> "התזכורת לא נקבעה. ${at.reason}"
            is ReminderTime.Answer.At -> {
                reminders.add(text, at.time.toInstant().toEpochMilli(), kind, sound)
                "התזכורת \"$text\" נקבעה ל-${ReminderTime.spoken(at.time)}, בצליל ${rings.label}."
            }
        }
    }

    private fun setSound(args: JSONObject): String {
        val asked = args.words("sound")
        val sound = ReminderSound.named(asked) ?: return "הצליל לא שונה. ${unknownSound(asked)}"
        val kind = ReminderKind.of(args.words("kind"))
        ReminderSounds.set(context, kind, sound)
        return "מעכשיו הצליל של \"${kind.label}\" הוא ${sound.label}."
    }

    private fun unknownSound(asked: String) = "אין צליל בשם \"$asked\". הצלילים: ${ReminderSound.labels}. שאלי איזה מהם."

    private fun cancel(words: String): String {
        val all = reminders.all()
        if (all.isEmpty()) return "אין תזכורות בטלפון."
        val zone = ZoneId.systemDefault()
        val found = if (words.isEmpty()) emptyList() else PhoneReminder.matching(all, words, zone)
        val single = found.singleOrNull()
        if (single != null) {
            val name = if (single.isFromCalendar) "התזכורת לפני הפגישה" else "התזכורת \"${single.text}\""
            reminders.take(single.id) ?: return "$name כבר צלצלה."
            return "$name בוטלה."
        }
        val listed = PhoneReminder.listed(found.ifEmpty { all }, zone)
        return "לא בוטל כלום. התזכורות:\n$listed"
    }

    /** A text argument, empty when the model left it out or sent null. */
    private fun JSONObject.words(key: String): String = if (isNull(key)) "" else optString(key).trim()

    private fun prop(type: String, description: String) = JSONObject().put("type", type).put("description", description)

    private fun kindProp(description: String) =
        prop("string", description).put("enum", JSONArray(ReminderKind.entries.map { it.key }))

    private fun soundProp(description: String) = prop("string", "$description, במספר או בשם. הצלילים: ${ReminderSound.labels}")

    private companion object {
        const val SET = "set_reminder"
        const val CANCEL = "cancel_reminder"
        const val SET_SOUND = "set_reminder_sound"
    }
}
