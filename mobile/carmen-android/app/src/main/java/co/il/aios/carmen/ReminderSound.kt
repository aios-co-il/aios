package co.il.aios.carmen

import android.content.ContentResolver
import android.content.Context
import android.media.RingtoneManager
import android.net.Uri
import androidx.annotation.RawRes
import androidx.core.content.edit

/** What a reminder is for. Each kind rings with its own sound, picked in the settings or by voice. */
enum class ReminderKind(val key: String, val label: String) {
    GENERAL("general", "תזכורת רגילה"),
    MEETING("meeting", "פגישה"),
    URGENT("urgent", "תזכורת דחופה");

    companion object {
        /** The kind with this [key]; anything else is a plain reminder. */
        fun of(key: String?): ReminderKind = entries.firstOrNull { it.key == key } ?: GENERAL
    }
}

/**
 * A sound a reminder can ring with, called by [label] or [number] on the screen and in speech. The
 * melodies were made for this app; [PHONE], the alarm sound set in the phone, has no number.
 * Numbers are what users know a sound by, so a new sound goes after the last numbered one.
 */
enum class ReminderSound(val key: String, val label: String, @RawRes private val file: Int?) {
    IRISH_WHISTLE("irish_whistle", "חליל אירי", R.raw.reminder_irish_whistle),
    LOW_WHISTLE("low_whistle", "חליל אירי נמוך", R.raw.reminder_low_whistle),
    IRISH_DANCE("irish_dance", "ריקוד אירי", R.raw.reminder_irish_dance),
    HARP("harp", "נבל", R.raw.reminder_harp),
    MARIMBA("marimba", "מרימבה", R.raw.reminder_marimba),
    PHONE("phone", "צלצול הטלפון", null);

    /** Its place in the list, from 1. */
    val number: Int? get() = if (file == null) null else ordinal + 1

    /** How the list shows it: "1. חליל אירי". */
    val title: String get() = number?.let { "$it. $label" } ?: label

    /** Named by the file, not by its number: Android keeps this address, and numbers change between versions. */
    fun uri(context: Context): Uri {
        if (file == null) return RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        val name = context.resources.getResourceEntryName(file)
        return Uri.parse("${ContentResolver.SCHEME_ANDROID_RESOURCE}://${context.packageName}/raw/$name")
    }

    companion object {
        val labels: String = entries.joinToString(", ") { sound -> listOfNotNull(sound.number, sound.label).joinToString(" ") }

        fun of(key: String?): ReminderSound? = entries.firstOrNull { it.key == key }

        /** The sound a user asked for, by its name or by its number ("שלוש", "מספר 3"). */
        fun named(said: String): ReminderSound? {
            val text = said.trim()
            return byName(text) ?: byNumber(text)
        }

        /** Its exact name, else the longest name inside what was said, else the first name with all the words said. */
        private fun byName(text: String): ReminderSound? {
            if (text.length < MIN_NAME_LENGTH) return null
            val words = text.split(" ").filter { it.isNotEmpty() }
            return entries.firstOrNull { it.label == text }
                ?: entries.filter { it.label in text }.maxByOrNull { it.label.length }
                ?: entries.firstOrNull { sound -> words.all { it in sound.label } }
        }

        /** Only when a single number was said, so "אחד או שתיים" is asked again. */
        private fun byNumber(text: String): ReminderSound? {
            val numbers = text.split(Regex("[^\\p{L}\\p{N}]+")).mapNotNull(::numberOf).distinct()
            val number = numbers.singleOrNull() ?: return null
            return entries.firstOrNull { it.number == number }
        }

        private fun numberOf(word: String): Int? =
            word.toIntOrNull() ?: NUMBER_WORDS.indexOfFirst { word in it || word.removePrefix("ה") in it }.takeIf { it >= 0 }?.plus(1)

        /** Until one is picked: the Irish whistle in זומי's own app, the phone's alarm sound in the others. */
        fun default(appLook: String): ReminderSound = if (appLook == CarmenLook.ZUMI) IRISH_WHISTLE else PHONE

        private const val MIN_NAME_LENGTH = 3

        /** The numbers as they are said, from one. */
        private val NUMBER_WORDS = listOf(
            setOf("אחת", "אחד", "ראשון"),
            setOf("שתיים", "שניים", "שני"),
            setOf("שלוש", "שלושה", "שלישי"),
            setOf("ארבע", "ארבעה", "רביעי"),
            setOf("חמש", "חמישה", "חמישי"),
        )
    }
}

/** The sound picked for each kind of reminder, kept on this phone. */
object ReminderSounds {
    private const val PREFS = "carmen_reminder_sounds"

    fun of(context: Context, kind: ReminderKind): ReminderSound =
        ReminderSound.of(prefs(context).getString(kind.key, null)) ?: ReminderSound.default(BuildConfig.ASSISTANT_LOOK)

    fun set(context: Context, kind: ReminderKind, sound: ReminderSound) {
        prefs(context).edit { putString(kind.key, sound.key) }
        PhoneReminders(context).keepForRestart()
    }

    /** What [reminder] rings with: the sound asked for with it, else its kind's. */
    fun of(context: Context, reminder: PhoneReminder): ReminderSound = reminder.sound ?: of(context, reminder.kind)

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
