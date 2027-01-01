package co.il.aios.carmen

import android.Manifest
import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.MediaStore
import org.json.JSONArray
import org.json.JSONObject

/**
 * The live conversation's tool that takes the last phone call's recording and opens WhatsApp or
 * the mail app with it attached, or [CallTranscriptActivity] when its text goes along. The app
 * never sends it: the user presses send.
 */
class ShareCallRecording(private val context: Context) {

    /** The Realtime function definition; ElevenLabs keeps the same one on its agent. */
    fun definition(): JSONObject = PhoneTools.tool(
        TOOL,
        "הכנת הודעה עם הקלטת שיחת הטלפון האחרונה: הכלי מוצא את ההקלטה בקבצים ופותח וואטסאפ או מייל כשהיא מצורפת. " +
            "הוא לא שולח: אמרי למשתמש איזו הקלטה צורפה ומתי נשמרה, ושעליו לבדוק את הנמען וללחוץ שלח. " +
            "לוואטסאפ מצאי קודם את המספר עם find_contact. אם המשתמש לא אמר איך לשלוח, שאלי. " +
            "ביקש תמלול של השיחה: with_transcript.",
        JSONObject()
            .put(
                "via",
                JSONObject().put("type", "string").put("enum", JSONArray(CallRecordingVia.entries.map { it.apiName }))
                    .put("description", "whatsapp_business רק כשהמשתמש ביקש וואטסאפ עסקי"),
            )
            .put("phone_number", prop("לוואטסאפ: מספר הנמען כפי שהחזיר find_contact"))
            .put("email", prop("למייל: הכתובת, אם המשתמש אמר אותה. בלי כתובת המשתמש ימלא אותה במייל"))
            .put("call_with", prop("רק כשהמשתמש ביקש שיחה עם אדם מסוים: שמו או המספר, כפי שמופיע בשם הקובץ"))
            .put(
                WITH_TRANSCRIPT,
                JSONObject().put("type", "boolean")
                    .put("description", "true כשהמשתמש ביקש גם תמלול של השיחה: נפתח מסך שמתמלל אותה, ומשם הוא שולח"),
            ),
        listOf("via"),
    )

    /** Never throws: problems come back as text the model can say. */
    fun run(args: JSONObject): PhoneTools.Result = PhoneTools.Result(
        runCatching { prepare(args) }.getOrElse { "הכנת ההקלטה נכשלה: ${it.message.orEmpty().take(120)}" },
    )

    private fun prepare(args: JSONObject): String {
        val via = CallRecordingVia.fromApiName(args.words("via")) ?: return "לא נאמר אם לשלוח בוואטסאפ או במייל. שאלי את המשתמש."
        val number = args.words("phone_number")
        if (via != CallRecordingVia.EMAIL && !PhoneNumber.isDialable(number)) return "חסר מספר תקין של הנמען. חפשי קודם עם find_contact."
        OtherApps.blocked(context)?.let { return it }
        if (context.checkSelfPermission(AUDIO_PERMISSION) != PackageManager.PERMISSION_GRANTED) {
            context.startActivity(Intent(context, AudioPermissionActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            return "עוד לא נשלח: חסרה הרשאה לקובצי השמע, ובקשה לאשר אותה מוצגת עכשיו במסך. אחרי שהמשתמש אומר שאישר, קראי שוב לכלי. " +
                "אם לא הוצגה בקשה, אפשר לאשר בהגדרות הטלפון ← אפליקציות ← ${context.getString(R.string.app_name)} ← הרשאות."
        }
        val with = args.words("call_with")
        val found = CallRecordings.latest(audioFiles(), with)
            ?: return if (with.isEmpty()) NOT_FOUND else "לא נמצאה הקלטה של שיחה עם \"$with\". אפשר לבקש את ההקלטה האחרונה."
        val file = ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, found.id)
        val target = CallRecordingTarget(via, if (via == CallRecordingVia.EMAIL) args.words("email") else number)
        val message = CallRecordingMessage(context).recording(file, target)
        if (message.resolveActivity(context.packageManager) == null) return "${via.spoken} לא מותקן בטלפון."
        if (args.optBoolean(WITH_TRANSCRIPT)) {
            // Without CLEAR_TOP, Android may only bring back a screen open for the same call, with the recipient asked for before.
            context.startActivity(
                CallTranscriptActivity.intent(context, file, found.spoken(), target)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            )
            return "נפתח מסך שמתמלל את ההקלטה: ${found.spoken()}. זה לוקח בדרך כלל עד דקה. עוד לא נשלח: " +
                "כשהתמלול מוכן, המשתמש קורא אותו במסך ולוחץ שם על השליחה."
        }
        context.startActivity(message.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        return "${via.spoken} נפתח עם ההקלטה: ${found.spoken()}. עוד לא נשלח: המשתמש בודק את הנמען ולוחץ שלח."
    }

    private fun audioFiles(): List<PhoneAudio> {
        val columns = arrayOf(
            MediaStore.Audio.Media._ID,
            MediaStore.Audio.Media.DISPLAY_NAME,
            MediaStore.Audio.Media.RELATIVE_PATH,
            MediaStore.Audio.Media.DATE_ADDED,
        )
        val files = mutableListOf<PhoneAudio>()
        context.contentResolver.query(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, columns, null, null, null)?.use { row ->
            while (row.moveToNext()) {
                files += PhoneAudio(row.getLong(0), row.getString(1).orEmpty(), row.getString(2).orEmpty(), row.getLong(3) * 1000)
            }
        }
        return files
    }

    /** A text argument, empty when the model left it out or sent null. */
    private fun JSONObject.words(key: String): String = if (isNull(key)) "" else optString(key).trim()

    private fun prop(description: String) = JSONObject().put("type", "string").put("description", description)

    companion object {
        const val TOOL = "share_call_recording"
        private const val WITH_TRANSCRIPT = "with_transcript"
        private const val NOT_FOUND = "לא נמצאו הקלטות של שיחות טלפון. הן קיימות רק כשהקלטת שיחות פעילה באפליקציית הטלפון, ושיחות וואטסאפ לא מוקלטות שם."

        val AUDIO_PERMISSION: String =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) Manifest.permission.READ_MEDIA_AUDIO
            else Manifest.permission.READ_EXTERNAL_STORAGE
    }
}
