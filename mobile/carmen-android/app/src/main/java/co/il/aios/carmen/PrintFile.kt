package co.il.aios.carmen

import android.content.Context
import android.content.Intent
import org.json.JSONArray
import org.json.JSONObject

/**
 * The assistant's tool that opens Android's print screen with a PDF or a photo from the phone.
 * It prints nothing itself: the user picks the printer there and presses print.
 */
class PrintFile(private val context: Context) {
    private val documents = PhoneDocuments(context)

    /** The Realtime function definition; ElevenLabs keeps the same one on its agent. */
    fun definition(): JSONObject = PhoneTools.tool(
        TOOL,
        "הדפסה של תמונה או של מסמך PDF מהטלפון: פותח את מסך ההדפסה. הכלי לא מדפיס: המשתמש בוחר מדפסת ולוחץ הדפסה. " +
            "בתמונה המשתמש בוחר אותה במסך שנפתח.",
        JSONObject()
            .put(
                "what",
                JSONObject().put("type", "string").put("enum", JSONArray(listOf(PHOTO, DOCUMENT))).put("description", "מה להדפיס"),
            )
            .put("name", JSONObject().put("type", "string").put("description", "במסמך: מילים משם הקובץ, או התיקייה והשם שהכלי החזיר. ריק: המשתמש יבחר את הקובץ במסך")),
        listOf("what"),
    )

    /** Never throws: problems come back as text the model can say. */
    fun run(args: JSONObject): PhoneTools.Result = PhoneTools.Result(
        runCatching { print(args.optString("what"), if (args.isNull("name")) "" else args.optString("name").trim()) }
            .getOrElse { "פתיחת ההדפסה נכשלה: ${it.message.orEmpty().take(120)}" },
    )

    private fun print(what: String, name: String): String {
        if (what != PHOTO && what != DOCUMENT) return "לא נאמר מה להדפיס. שאלי את המשתמש."
        OtherApps.blocked(context)?.let { return it }
        if (what == PHOTO) {
            start(PrintActivity.pickPhoto(context))
            return "נפתחה בחירת תמונה. אחרי שהמשתמש בוחר נפתח מסך ההדפסה, ושם הוא בוחר מדפסת ומאשר. עוד לא הודפס כלום."
        }
        // Without "all files access" the user picks the file instead: that needs no permission.
        if (name.isEmpty() || !PhoneDocuments.allowed()) {
            start(PrintActivity.pickDocument(context))
            return "נפתחה בחירת קובץ PDF. אחרי שהמשתמש בוחר נפתח מסך ההדפסה, ושם הוא בוחר מדפסת ומאשר. עוד לא הודפס כלום."
        }
        val found = DocumentNames.matching(documents.all(), name)
        val file = found.singleOrNull() ?: return if (found.isEmpty()) {
            "לא נמצא בטלפון מסמך שמתאים ל\"$name\". אפשר לקרוא שוב בלי שם, והמשתמש יבחר את הקובץ."
        } else {
            "נמצאו כמה קבצים: ${found.take(MAX_LISTED).joinToString("; ", transform = DocumentNames::spoken)}. " +
                "שאלי את המשתמש איזה, וקראי שוב עם התיקייה והשם כמו שהם כתובים כאן."
        }
        if (!file.name.endsWith(".pdf", ignoreCase = true)) {
            return "אי אפשר להדפיס מכאן את \"${file.name}\", רק PDF ותמונות. אפשר לפתוח אותו עם open_file ולהדפיס מהתפריט של האפליקציה שלו."
        }
        start(PrintActivity.document(context, documents.uri(file.id), file.name))
        return "מסך ההדפסה נפתח עם \"${file.name}\". עוד לא הודפס: המשתמש בוחר מדפסת ומאשר שם."
    }

    private fun start(screen: Intent) = context.startActivity(screen.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))

    companion object {
        const val TOOL = "print_file"
        private const val PHOTO = "photo"
        private const val DOCUMENT = "document"
        private const val MAX_LISTED = 6
    }
}
