package co.il.aios.carmen

import android.content.Context
import android.content.Intent
import android.content.IntentSender
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject

/** One row on [TidyActivity], such as a set of duplicates: what it is, and whether it comes ticked ([sure]). */
data class TidyGroup(val title: String, val details: String, val sure: Boolean, val picture: Uri? = null)

/** What approving did: it is done, or Android's own dialog has to be accepted first. */
sealed interface TidyOutcome {
    data class Done(val message: String) : TidyOutcome

    /** [accepted] runs once the user accepted Android's dialog, and says what happened. */
    data class AskSystem(val dialog: IntentSender, val accepted: () -> String) : TidyOutcome
}

/** One kind of tidying that [TidyActivity] shows. All but [permissions] is blocking, off the main thread. */
interface TidyJob {
    /** Asked together; the job works once the phone granted all of them. */
    val permissions: List<String>

    /** Needs "all files access" too, which only the phone's settings give ([PhoneDocuments]). */
    val allFilesAccess: Boolean get() = false

    /** Finds the rows; [progress] gets done and total, and [stopped] ends the scan early. */
    fun scan(progress: (Int, Int) -> Unit, stopped: () -> Boolean): List<TidyGroup>

    /** Handles the groups the user ticked, by their place in the last [scan]. */
    fun apply(picked: List<Int>): TidyOutcome

    /** Whether the last [apply] can be taken back. */
    fun canUndo(): Boolean

    fun undo(): TidyOutcome
}

/** What can be tidied, by the name the model gives it, with its words on the screen. */
enum class TidyKind(val apiName: String, val title: Int, val note: Int, val approve: Int, val job: (Context) -> TidyJob) {
    CONTACTS("contacts", R.string.tidy_contacts_title, R.string.tidy_contacts_note, R.string.tidy_contacts_approve, ::ContactTidy),
    PHOTOS("photos", R.string.tidy_photos_title, R.string.tidy_media_note, R.string.tidy_media_approve, { MediaTidy(it, MediaTidy.Library.PHOTOS) }),
    VIDEOS("videos", R.string.tidy_videos_title, R.string.tidy_media_note, R.string.tidy_media_approve, { MediaTidy(it, MediaTidy.Library.VIDEOS) }),
    FILES("files", R.string.tidy_files_title, R.string.tidy_files_note, R.string.tidy_media_approve, ::DocumentTidy),
    CALL_RECORDINGS("call_recordings", R.string.tidy_recordings_title, R.string.tidy_recordings_note, R.string.tidy_media_approve, ::RecordingTidy),
}

/**
 * The assistant's tool that opens the tidying screen. The tool itself merges and deletes
 * nothing: only the user does, on that screen, so no misheard word can change the phone.
 */
class TidyPhone(private val context: Context) {

    /** The Realtime function definition; ElevenLabs keeps the same one on its agent. */
    fun definition(): JSONObject = PhoneTools.tool(
        TOOL,
        "סידור בטלפון: פותח מסך שמחפש כפילויות, או הקלטות ישנות של שיחות טלפון (call_recordings), ומציג מה נמצא. הכלי לא מאחד ולא מוחק כלום: המשתמש מסמן ומאשר במסך. " +
            "אמרי לו שהמסך נפתח ושהאישור שם, ואל תגידי שמשהו סודר.",
        JSONObject().put(
            "what",
            JSONObject().put("type", "string").put("enum", JSONArray(TidyKind.entries.map { it.apiName }))
                .put("description", "מה לסדר"),
        ),
        listOf("what"),
    )

    /** Never throws: problems come back as text the model can say. */
    fun run(args: JSONObject): PhoneTools.Result = PhoneTools.Result(
        runCatching { open(args.optString("what").trim()) }
            .getOrElse { "פתיחת מסך הסידור נכשלה: ${it.message.orEmpty().take(120)}" },
    )

    private fun open(what: String): String {
        val kind = TidyKind.entries.firstOrNull { it.apiName == what } ?: return "לא נאמר מה לסדר. שאלי את המשתמש."
        OtherApps.blocked(context)?.let { return it }
        // CLEAR_TOP replaces a list that is still open: without it Android may only bring that one back, whatever was asked now.
        context.startActivity(
            TidyActivity.intent(context, kind).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
        )
        return "המסך \"${context.getString(kind.title)}\" נפתח ומחפש. עוד לא שונה כלום: המשתמש בודק את הרשימה ומאשר שם."
    }

    companion object {
        const val TOOL = "tidy_phone"
    }
}
