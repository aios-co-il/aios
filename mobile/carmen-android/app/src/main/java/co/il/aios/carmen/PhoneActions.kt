package co.il.aios.carmen

import android.content.Context
import org.json.JSONObject

/**
 * Everything the assistant can do on the phone itself: contacts, dialing, media, reminders, the
 * last call's recording, opening apps and documents, printing, navigation and duplicates. A live conversation ([ConversationTools]) and the typed
 * chat ([TypedPhoneTurn]) both take their tools from here, so a new one reaches both.
 */
class PhoneActions(context: Context) {
    private val phone = PhoneTools(context)
    private val reminders = ReminderTools(context)
    private val callRecording = ShareCallRecording(context)
    private val openApp = OpenApp(context)
    private val openFile = OpenFile(context)
    private val printFile = PrintFile(context)
    private val navigate = Navigate(context)
    private val tidy = TidyPhone(context)

    fun handles(name: String): Boolean =
        name == ShareCallRecording.TOOL || name == OpenApp.TOOL || name == OpenFile.TOOL || name == PrintFile.TOOL || name == TidyPhone.TOOL || navigate.handles(name) ||
            phone.handles(name) || reminders.handles(name)

    /** Realtime function definitions. */
    fun definitions(): List<JSONObject> =
        phone.definitions() + reminders.definitions() + callRecording.definition() + openApp.definition() +
            openFile.definition() + printFile.definition() + navigate.definitions() + tidy.definition()

    /** Blocking. Never throws: problems come back as text the model can say. */
    fun run(name: String, args: JSONObject): PhoneTools.Result = when {
        name == ShareCallRecording.TOOL -> callRecording.run(args)
        name == OpenApp.TOOL -> openApp.run(args)
        name == OpenFile.TOOL -> openFile.run(args)
        name == PrintFile.TOOL -> printFile.run(args)
        name == TidyPhone.TOOL -> tidy.run(args)
        navigate.handles(name) -> navigate.run(name, args)
        reminders.handles(name) -> reminders.run(name, args)
        else -> phone.run(name, args)
    }
}
