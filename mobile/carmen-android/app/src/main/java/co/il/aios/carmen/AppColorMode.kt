package co.il.aios.carmen

import android.content.Context
import androidx.appcompat.app.AppCompatDelegate
import androidx.core.content.edit

/**
 * The app's dark or light mode, the phone's own choice as the web's is the browser's
 * (`src/theme/appColorMode.ts`). It starts dark, and light in זומי's own app. The colours are `values/colors.xml` for light
 * and `values-night/colors.xml` for dark.
 */
enum class AppColorMode(val value: String, private val nightMode: Int) {
    DARK("dark", AppCompatDelegate.MODE_NIGHT_YES),
    LIGHT("light", AppCompatDelegate.MODE_NIGHT_NO);

    /** Shows the app in this mode; the open screens redraw themselves. */
    fun apply() = AppCompatDelegate.setDefaultNightMode(nightMode)

    companion object {
        private const val PREFS = "carmen_appearance"
        private const val KEY_MODE = "color_mode"

        /** The mode stored under [value]; the default of the app built as [appLook] for nothing or anything else. */
        fun of(value: String?, appLook: String): AppColorMode =
            entries.firstOrNull { it.value == value } ?: if (appLook == CarmenLook.ZUMI) LIGHT else DARK

        fun stored(context: Context): AppColorMode =
            of(prefs(context).getString(KEY_MODE, null), BuildConfig.ASSISTANT_LOOK)

        fun choose(context: Context, mode: AppColorMode) {
            prefs(context).edit { putString(KEY_MODE, mode.value) }
            mode.apply()
        }

        private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    }
}
