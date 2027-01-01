package co.il.aios.carmen

import android.content.ClipData
import android.content.Context
import android.content.Intent
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * The assistant's tool that finds a document on the phone and opens it, or opens Android's share
 * list with it. It sends nothing: the user picks the app and the recipient, and presses send.
 */
class OpenFile(private val context: Context) {
    private val documents = PhoneDocuments(context)

    /** The Realtime function definition; ElevenLabs keeps the same one on its agent. */
    fun definition(): JSONObject = PhoneTools.tool(
        TOOL,
        "מציאת קובץ או מסמך ששמור בטלפון עצמו (PDF, וורד, אקסל) ופתיחה שלו, או פתיחת רשימת השיתוף איתו. " +
            "הכלי לא שולח: בשיתוף המשתמש בוחר אפליקציה ונמען ולוחץ שלח. קבצים ששמורים במערכת או בדרייב לא נמצאים כאן.",
        JSONObject()
            .put("name", prop("מילים משם הקובץ, כפי שהמשתמש אמר. ריק: הקובץ האחרון שנשמר בטלפון"))
            .put("action", prop("share רק כשהמשתמש ביקש לשלוח או לשתף").put("enum", JSONArray(listOf(OPEN, SHARE)))),
        listOf("name", "action"),
    )

    /** Never throws: problems come back as text the model can say. */
    fun run(args: JSONObject): PhoneTools.Result = PhoneTools.Result(
        runCatching { open(args.words("name"), share = args.words("action") == SHARE) }
            .getOrElse { "פתיחת הקובץ נכשלה: ${it.message.orEmpty().take(120)}" },
    )

    private fun open(name: String, share: Boolean): String {
        OtherApps.blocked(context)?.let { return it }
        if (!PhoneDocuments.allowed()) {
            context.startActivity(PhoneDocuments.accessScreen(context).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            return "הקובץ עוד לא נפתח: חסרה גישה לקבצים, ומסך ההגדרות שלה נפתח עכשיו. אחרי שהמשתמש מדליק שם את המתג ואומר שאישר, קראי שוב לכלי."
        }
        val found = DocumentNames.matching(documents.all(), name)
        if (found.isEmpty()) return "לא נמצא בטלפון מסמך שמתאים ל\"$name\". נסי פעם אחת פחות מילים, ואם גם אז לא נמצא אמרי למשתמש."
        if (found.size > 1) {
            val more = if (found.size > MAX_LISTED) " ועוד ${found.size - MAX_LISTED}" else ""
            return "נמצאו כמה קבצים, מהחדש לישן: ${found.take(MAX_LISTED).joinToString("; ", transform = ::spoken)}$more. " +
                "שאלי את המשתמש איזה, וקראי שוב עם השם המלא שלו."
        }
        return if (share) share(found.single()) else view(found.single())
    }

    private fun view(file: StoredFile): String {
        val uri = documents.uri(file.id)
        val view = Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, context.contentResolver.getType(uri) ?: ANY_TYPE)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        // The list of apps says so itself when none of them opens this kind of file.
        start(Intent.createChooser(view, file.name))
        return "הקובץ ${spoken(file)} נמצא, ונפתחה הבחירה באיזו אפליקציה לפתוח אותו."
    }

    private fun share(file: StoredFile): String {
        val uri = documents.uri(file.id)
        val send = Intent(Intent.ACTION_SEND)
            .setType(context.contentResolver.getType(uri) ?: ANY_TYPE)
            .putExtra(Intent.EXTRA_STREAM, uri)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            .apply { clipData = ClipData.newRawUri(null, uri) }
        start(Intent.createChooser(send, file.name))
        return "רשימת השיתוף נפתחה עם הקובץ ${spoken(file)}. עוד לא נשלח: המשתמש בוחר לאן ולוחץ שלח."
    }

    private fun start(chooser: Intent) = context.startActivity(chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))

    private fun spoken(file: StoredFile): String =
        "\"${file.name}\" (${file.folder.trimEnd('/')}, ${SimpleDateFormat("d.M.yyyy", Locale.US).format(Date(file.addedAt * 1000))})"

    /** A text argument, empty when the model left it out or sent null. */
    private fun JSONObject.words(key: String): String = if (isNull(key)) "" else optString(key).trim()

    private fun prop(description: String) = JSONObject().put("type", "string").put("description", description)

    companion object {
        const val TOOL = "open_file"
        private const val OPEN = "open"
        private const val SHARE = "share"
        private const val ANY_TYPE = "*/*"
        private const val MAX_LISTED = 6
    }
}
