package co.il.aios.carmen

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioManager
import android.net.Uri
import android.os.Bundle
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.telecom.TelecomManager
import android.view.KeyEvent
import org.json.JSONArray
import org.json.JSONObject

/**
 * Tools that act on the phone itself during a live conversation: find a contact, call, and
 * control media. They run only on the device; contacts never leave the phone except as the
 * short answer the voice model reads back.
 */
class PhoneTools(private val context: Context) {

    /**
     * A tool's answer for the model, and an optional step to run once the conversation ends.
     * [handedOff]: a project has the request, and its answer comes later ([ProjectReplies]).
     */
    data class Result(
        val output: String,
        val handedOff: Boolean = false,
        val afterConversation: (() -> Unit)? = null,
    )

    fun handles(name: String): Boolean = name in NAMES

    /** Realtime function definitions, appended to the session's own tools. */
    fun definitions(): List<JSONObject> = listOf(
        tool(
            FIND_CONTACT,
            "חיפוש באנשי הקשר של הטלפון לפי שם (גם חלקי, בעברית או באנגלית) או לפי מספר טלפון. מחזיר שמות ומספרים. השתמשי לפני כל שיחה, וגם כשהמשתמש נותן מספר ושואל של מי הוא.",
            JSONObject().put("query", stringProp("השם או חלק ממנו כפי שהמשתמש אמר, או מספר טלפון")),
            listOf("query"),
        ),
        tool(
            CALL_PHONE,
            "חיוג מהטלפון של המשתמש. קראי רק אחרי שאמרת בקול למי ולאיזה מספר את מתקשרת והמשתמש אישר במפורש. " +
                "אם יש כמה התאמות, שאלי קודם למי. השיחה איתך תסתיים כדי שהחיוג יתחיל. " +
                "כשהמשתמש מבקש חיוג חסוי, הוסיפי ${PhoneNumber.HIDDEN_PREFIX} לפני המספר.",
            JSONObject()
                .put("phone_number", stringProp("המספר לחיוג, כפי שהחזיר find_contact או שהמשתמש הכתיב"))
                .put("contact_name", stringProp("שם איש הקשר, אם ידוע"))
                .put("user_confirmed", JSONObject().put("type", "boolean").put("description", "true רק אחרי אישור מפורש של המשתמש")),
            listOf("phone_number", "user_confirmed"),
        ),
        tool(
            MEDIA_CONTROL,
            "שליטה במדיה בטלפון (מוזיקה, פודקאסטים, סרטונים): הפעלה, עצירה, הבא, הקודם, הגברה והנמכה. " +
                "הפעלה (play) מתבצעת בסוף השיחה איתך, כדי שהמוזיקה לא תתנגש בשיחה.",
            JSONObject().put(
                "action",
                JSONObject().put("type", "string").put("enum", JSONArray(MediaAction.entries.map { it.apiName })),
            ),
            listOf("action"),
        ),
    )

    /** Runs a phone tool. Never throws: problems come back as text the model can say. */
    fun run(name: String, args: JSONObject): Result = runCatching {
        when (name) {
            FIND_CONTACT -> Result(findContacts(args.optString("query")))
            CALL_PHONE -> call(args)
            MEDIA_CONTROL -> media(args.optString("action"))
            else -> Result("כלי לא מוכר")
        }
    }.getOrElse { Result("הפעולה בטלפון נכשלה: ${it.message.orEmpty().take(120)}") }

    private fun findContacts(query: String): String {
        if (query.isBlank()) return "לא נאמר שם או מספר לחיפוש."
        if (!granted(Manifest.permission.READ_CONTACTS)) return noContactsPermission()
        val found = ContactSearch.find(loadContacts(), query.trim(), MAX_MATCHES)
        if (found.total == 0) {
            return if (ContactSearch.isNumber(query)) "המספר $query לא שמור באנשי הקשר." else "לא נמצא איש קשר בשם \"$query\"."
        }
        // Similar names go out without numbers: the number comes only with the name the user chose.
        val lines = found.contacts.map { contact ->
            if (found.similar) contact.name else "${contact.name} — " + contact.numbers.joinToString(", ") { "${it.label}: ${it.number}" }
        }
        val more = found.total - found.contacts.size
        val intro = "לא נמצאה התאמה מלאה לשם \"$query\". אלה השמות הדומים ביותר. שאלי את המשתמש אם התכוון לאחד מהם, ואז חפשי שוב בשם המלא כדי לקבל את המספר.".takeIf { found.similar }
        return (listOfNotNull(intro) + lines + listOfNotNull(if (more > 0) "ועוד $more התאמות. שאלי שם משפחה או פרט נוסף כדי לצמצם." else null))
            .joinToString("\n")
    }

    /** Every phone number in the contacts, from all accounts on the phone (Google, SIM, phone). */
    private fun loadContacts(): List<PhoneContact> {
        val rows = mutableListOf<Pair<String, ContactNumber>>()
        context.contentResolver.query(
            Phone.CONTENT_URI,
            arrayOf(Phone.DISPLAY_NAME, Phone.NUMBER, Phone.TYPE, Phone.LABEL),
            null,
            null,
            null,
        )?.use { cursor ->
            while (cursor.moveToNext()) {
                val name = cursor.getString(0) ?: continue
                val number = cursor.getString(1) ?: continue
                val label = Phone.getTypeLabel(context.resources, cursor.getInt(2), cursor.getString(3)).toString()
                rows += name to ContactNumber(number, label)
            }
        }
        return ContactSearch.merge(rows)
    }

    private fun call(args: JSONObject): Result {
        val number = args.optString("phone_number")
        if (!args.optBoolean("user_confirmed", false)) {
            return Result("עוד לא חייגתי: קודם אמרי למי ולאיזה מספר, וחכי לאישור של המשתמש.")
        }
        if (!PhoneNumber.isDialable(number)) return Result("המספר \"$number\" לא תקין לחיוג.")
        if (!granted(Manifest.permission.CALL_PHONE)) return Result(noCallPermission())
        val who = args.optString("contact_name").ifBlank { number }
        return Result("מתקשרת עכשיו ל$who. אמרי משפט קצר אחד, השיחה איתך מסתיימת והחיוג מתחיל.") {
            placeCall(PhoneNumber.normalize(number))
        }
    }

    /** Checked just above; lint cannot follow the [granted] helper. */
    @SuppressLint("MissingPermission")
    private fun placeCall(number: String) {
        if (!granted(Manifest.permission.CALL_PHONE)) return
        // Telecom places the call itself, so it works with the screen locked and the app in the background.
        context.getSystemService(TelecomManager::class.java)
            .placeCall(Uri.fromParts("tel", number, null), Bundle())
    }

    private fun media(actionName: String): Result {
        val action = MediaAction.fromApiName(actionName) ?: return Result("פעולת מדיה לא מוכרת: $actionName")
        val audio = context.getSystemService(AudioManager::class.java)
        val perform = {
            when (action) {
                MediaAction.VOLUME_UP -> audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_RAISE, AudioManager.FLAG_SHOW_UI)
                MediaAction.VOLUME_DOWN -> audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI)
                else -> {
                    audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, action.keyCode))
                    audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, action.keyCode))
                }
            }
        }
        if (action == MediaAction.PLAY) return Result("מפעילה את המדיה בסוף השיחה. אמרי משפט קצר.") { perform() }
        perform()
        return Result(action.done)
    }

    private fun granted(permission: String) =
        context.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED

    private fun stringProp(description: String) = JSONObject().put("type", "string").put("description", description)

    private fun noContactsPermission() = "אין לי הרשאה לאנשי הקשר. ${howToAllow()}"

    private fun noCallPermission() = "אין לי הרשאה לחייג. ${howToAllow()}"

    private fun howToAllow() =
        "אפשר לאשר במסך הבית של האפליקציה או בהגדרות הטלפון ← אפליקציות ← ${context.getString(R.string.app_name)} ← הרשאות."

    companion object {
        const val FIND_CONTACT = "find_contact"
        const val CALL_PHONE = "call_phone"
        const val MEDIA_CONTROL = "media_control"
        private val NAMES = setOf(FIND_CONTACT, CALL_PHONE, MEDIA_CONTROL)
        private const val MAX_MATCHES = 8

        /** A Realtime function definition. */
        fun tool(name: String, description: String, properties: JSONObject, required: List<String>): JSONObject =
            JSONObject().put("type", "function").put("name", name).put("description", description).put(
                "parameters",
                JSONObject().put("type", "object").put("properties", properties).put("required", JSONArray(required)),
            )
    }
}

/** Media actions Carmen can take on the phone, with their media key and spoken confirmation. */
enum class MediaAction(val apiName: String, val keyCode: Int, val done: String) {
    PLAY("play", KeyEvent.KEYCODE_MEDIA_PLAY, "מופעל"),
    PAUSE("pause", KeyEvent.KEYCODE_MEDIA_PAUSE, "עצרתי את המדיה."),
    NEXT("next", KeyEvent.KEYCODE_MEDIA_NEXT, "עברתי לבא בתור."),
    PREVIOUS("previous", KeyEvent.KEYCODE_MEDIA_PREVIOUS, "חזרתי לקודם."),
    VOLUME_UP("volume_up", KeyEvent.KEYCODE_VOLUME_UP, "הגברתי."),
    VOLUME_DOWN("volume_down", KeyEvent.KEYCODE_VOLUME_DOWN, "הנמכתי."),
    ;

    companion object {
        fun fromApiName(name: String): MediaAction? = entries.firstOrNull { it.apiName == name.trim().lowercase() }
    }
}

/** Phone numbers as the voice model passes them: digits with spaces, dashes or a leading +. */
object PhoneNumber {
    /** Dialed before a number, it hides the caller's own number for that one call. */
    const val HIDDEN_PREFIX = "#31#"

    fun normalize(raw: String): String = raw.filter { it.isDigit() || it == '+' || it == '*' || it == '#' }

    /** Digits with the country code, as WhatsApp names a chat; a number without one is Israeli. */
    fun international(raw: String): String {
        val digits = raw.filter { it.isDigit() }
        return when {
            digits.startsWith("00") -> digits.drop(2)
            digits.startsWith("0") -> "972" + digits.drop(1)
            else -> digits
        }
    }

    /** A number Android can dial: 3 to 15 digits, + only at the start, with or without [HIDDEN_PREFIX]. */
    fun isDialable(raw: String): Boolean {
        val number = normalize(raw).removePrefix(HIDDEN_PREFIX)
        val digits = number.count { it.isDigit() }
        return digits in 3..15 && number.lastIndexOf('+') <= 0
    }
}
