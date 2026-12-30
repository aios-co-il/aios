package co.il.aios.carmen

import android.app.ActivityManager
import android.app.KeyguardManager
import android.content.Context
import android.provider.Settings

/** Whether a live conversation can bring another app's screen up now. */
object OtherApps {
    /** Why Android would ignore the request without a word, worded for the model; null when it opens. */
    fun blocked(context: Context): String? {
        if (context.getSystemService(KeyguardManager::class.java).isKeyguardLocked) {
            return "הטלפון נעול. בקשי מהמשתמש לפתוח את הנעילה ואז לבקש שוב."
        }
        val process = ActivityManager.RunningAppProcessInfo().also(ActivityManager::getMyMemoryState)
        val onScreen = process.importance <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
        if (onScreen || Settings.canDrawOverlays(context)) return null
        return "אנדרואיד לא מאפשר לפתוח אפליקציה כשהשיחה ברקע. אפשר לחזור למסך השיחה, או לאשר הצגה מעל אפליקציות אחרות בהגדרות של ${context.getString(R.string.app_name)}."
    }
}
