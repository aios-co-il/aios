package co.il.aios.carmen

import android.content.Context
import android.content.Intent
import org.json.JSONObject

/** The live conversation's tool that opens another app on the phone; the conversation goes on. */
class OpenApp(private val context: Context) {

    private data class Installed(val label: String, val packageName: String)

    /** The Realtime function definition; ElevenLabs keeps the same one on its agent. */
    fun definition(): JSONObject = PhoneTools.tool(
        TOOL,
        "פתיחת אפליקציה שמותקנת בטלפון לפי שמה, כשהמשתמש מבקש. רק פותחת אותה, ולא עושה בה כלום.",
        JSONObject().put(
            "app_name",
            JSONObject().put("type", "string")
                .put("description", "השם כפי שהוא מופיע בטלפון. שם לועזי באותיות אנגליות, למשל Waze או Spotify"),
        ),
        listOf("app_name"),
    )

    /** Never throws: problems come back as text the model can say. */
    fun run(args: JSONObject): PhoneTools.Result = PhoneTools.Result(
        runCatching { open(args.optString("app_name").trim()) }
            .getOrElse { "פתיחת האפליקציה נכשלה: ${it.message.orEmpty().take(120)}" },
    )

    /** The names of the installed apps that fit [name]; the tool opens an app only when it is the one. */
    fun matching(name: String): List<String> = AppNames.matching(installed().map { it.label }, name)

    private fun open(name: String): String {
        if (name.isEmpty()) return "לא נאמר איזו אפליקציה לפתוח."
        val apps = installed()
        val found = AppNames.matching(apps.map { it.label }, name)
        if (found.isEmpty()) return "לא נמצאה אפליקציה בשם \"$name\". נסי פעם אחת שם אחר שלה, בעברית או באנגלית, ואם גם הוא לא נמצא אמרי למשתמש."
        if (found.size > 1) return "יש כמה אפליקציות מתאימות: ${found.joinToString(", ")}. שאלי את המשתמש איזו."
        val app = apps.first { it.label == found.single() }
        OtherApps.blocked(context)?.let { return it }
        val launch = context.packageManager.getLaunchIntentForPackage(app.packageName)
            ?: return "אי אפשר לפתוח את ${app.label} מכאן."
        context.startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        return "${app.label} נפתחת. השיחה איתך ממשיכה."
    }

    private fun installed(): List<Installed> {
        val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        return context.packageManager.queryIntentActivities(launcher, 0)
            .map { Installed(it.loadLabel(context.packageManager).toString(), it.activityInfo.packageName) }
    }

    companion object {
        const val TOOL = "open_app"
    }
}

/** Finds the app the user named among the names on the phone. */
object AppNames {
    /** The names that fit [asked] best: the same name, else ones that open with it, else ones that contain it. */
    fun matching(names: List<String>, asked: String): List<String> {
        val wanted = plain(asked)
        if (wanted.isEmpty()) return emptyList()
        val rules = listOf<(String) -> Boolean>({ it == wanted }, { it.startsWith(wanted) }, { it.contains(wanted) })
        return rules.firstNotNullOfOrNull { rule -> names.distinct().filter { rule(plain(it)) }.ifEmpty { null } }.orEmpty()
    }

    private fun plain(name: String): String = name.lowercase().filter { it.isLetterOrDigit() }
}
