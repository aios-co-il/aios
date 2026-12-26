package co.il.aios.carmen

import android.app.Activity
import android.content.Intent
import android.view.View
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity

/**
 * The app's four screens and the bottom tabs between them (`layout/app_tabs.xml`): the chat,
 * where Carmen is written to, dictated to or called live; the tasks; the recordings; and the settings. A tab
 * brings its screen to the front as it was left, without an animation, so the four read as one
 * screen with four faces.
 */
enum class AppTab(val tabId: Int, val screen: Class<out Activity>) {
    CHAT(R.id.tab_chat, ChatActivity::class.java),
    TASKS(R.id.tab_tasks, TasksActivity::class.java),
    RECORDINGS(R.id.tab_recordings, RecordingsActivity::class.java),
    SETTINGS(R.id.tab_settings, SettingsActivity::class.java),
}

/** Marks [current] in this screen's tabs and opens the others' screens on a tap. */
fun Activity.bindTabs(current: AppTab) {
    AppTab.entries.forEach { tab ->
        val view = findViewById<View>(tab.tabId)
        view.isSelected = tab == current
        if (tab != current) view.setOnClickListener { openTab(tab) }
    }
}

fun Activity.openTab(tab: AppTab) {
    startActivity(
        Intent(this, tab.screen).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or Intent.FLAG_ACTIVITY_NO_ANIMATION),
    )
}

/** Back on any other tab returns to the chat, the app's home. */
fun AppCompatActivity.backToChat() {
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() = openTab(AppTab.CHAT)
    })
}
