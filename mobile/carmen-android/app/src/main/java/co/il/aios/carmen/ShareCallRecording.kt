package co.il.aios.carmen

import android.Manifest
import android.content.ClipData
import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import org.json.JSONArray
import org.json.JSONObject

/**
 * The live conversation's tool that takes the last phone call's recording and opens WhatsApp or
 * the mail app with it attached. The app never sends it: the user presses send there.
 */
class ShareCallRecording(private val context: Context) {

    /** The Realtime function definition; ElevenLabs keeps the same one on its agent. */
    fun definition(): JSONObject = PhoneTools.tool(
        TOOL,
        "הכנת הודעה עם הקלטת שיחת הטלפון האחרונה: הכלי מוצא את ההקלטה בקבצים ופותח וואטסאפ או מייל כשהיא מצורפת. " +
            "הוא לא שולח: אמרי למשתמש איזו הקלטה צורפה ומתי נשמרה, ושעליו לבדוק את הנמען וללחוץ שלח. " +
            "לוואטסאפ מצאי קודם את המספר עם find_contact. אם המשתמש לא אמר איך לשלוח, שאלי.",
        JSONObject()
            .put(
                "via",
                JSONObject().put("type", "string").put("enum", JSONArray(Via.entries.map { it.apiName }))
                    .put("description", "whatsapp_business רק כשהמשתמש ביקש וואטסאפ עסקי"),
            )
            .put("phone_number", prop("לוואטסאפ: מספר הנמען כפי שהחזיר find_contact"))
            .put("email", prop("למייל: הכתובת, אם המשתמש אמר אותה. בלי כתובת המשתמש ימלא אותה במייל"))
            .put("call_with", prop("רק כשהמשתמש ביקש שיחה עם אדם מסוים: שמו או המספר, כפי שמופיע בשם הקובץ")),
        listOf("via"),
    )

    /** Never throws: problems come back as text the model can say. */
    fun run(args: JSONObject): PhoneTools.Result = PhoneTools.Result(
        runCatching { prepare(args) }.getOrElse { "הכנת ההקלטה נכשלה: ${it.message.orEmpty().take(120)}" },
    )

    private fun prepare(args: JSONObject): String {
        val via = Via.entries.firstOrNull { it.apiName == args.words("via") } ?: return "לא נאמר אם לשלוח בוואטסאפ או במייל. שאלי את המשתמש."
        val number = args.words("phone_number")
        if (via != Via.EMAIL && !PhoneNumber.isDialable(number)) return "חסר מספר תקין של הנמען. חפשי קודם עם find_contact."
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
        val message = if (via == Via.EMAIL) mail(file, args.words("email")) else whatsApp(file, via, number)
        if (message.resolveActivity(context.packageManager) == null) return "${via.spoken} לא מותקן בטלפון."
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

    /** WhatsApp opens the chat of `jid`; a version that ignores it asks the user to pick the chat. */
    private fun whatsApp(file: Uri, via: Via, number: String): Intent =
        attach(file)
            .setType(context.contentResolver.getType(file) ?: "audio/*")
            .setPackage(via.app)
            .putExtra("jid", "${PhoneNumber.international(number)}@s.whatsapp.net")

    /**
     * The selector keeps apps that are not mail apps out. The message has no type: Android matches
     * the selector together with it, and no app takes a `mailto:` of an audio type.
     */
    private fun mail(file: Uri, address: String): Intent = attach(file).apply {
        selector = Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:"))
        putExtra(Intent.EXTRA_SUBJECT, context.getString(R.string.call_recording_subject))
        if (address.isNotEmpty()) putExtra(Intent.EXTRA_EMAIL, arrayOf(address))
    }

    private fun attach(file: Uri): Intent = Intent(Intent.ACTION_SEND)
        .putExtra(Intent.EXTRA_STREAM, file)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        .apply { clipData = ClipData.newRawUri(null, file) }

    /** A text argument, empty when the model left it out or sent null. */
    private fun JSONObject.words(key: String): String = if (isNull(key)) "" else optString(key).trim()

    private fun prop(description: String) = JSONObject().put("type", "string").put("description", description)

    /** The WhatsApp apps are also in the manifest's `queries`, and so is `mailto:`. */
    private enum class Via(val apiName: String, val spoken: String, val app: String? = null) {
        WHATSAPP("whatsapp", "וואטסאפ", "com.whatsapp"),
        WHATSAPP_BUSINESS("whatsapp_business", "וואטסאפ עסקי", "com.whatsapp.w4b"),
        EMAIL("email", "אפליקציית מייל"),
    }

    companion object {
        const val TOOL = "share_call_recording"
        private const val NOT_FOUND = "לא נמצאו הקלטות של שיחות טלפון. הן קיימות רק כשהקלטת שיחות פעילה באפליקציית הטלפון, ושיחות וואטסאפ לא מוקלטות שם."

        val AUDIO_PERMISSION: String =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) Manifest.permission.READ_MEDIA_AUDIO
            else Manifest.permission.READ_EXTERNAL_STORAGE
    }
}
