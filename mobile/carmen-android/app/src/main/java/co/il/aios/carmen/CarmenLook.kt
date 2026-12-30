package co.il.aios.carmen

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.widget.ImageView
import androidx.core.content.edit
import org.json.JSONArray
import kotlin.concurrent.thread

/**
 * How the app shows the assistant, by the site's rule: the character the user picked in the
 * organization (`carmen_persona_choices`, see [PersonaChoice]), else the style chosen on the web under Settings →
 * Branding → סגנון כרמן (`tenant_settings.carmen_avatar_style`): the glass orb by default, the
 * Mini Me in the user's male or female set, or the illustrated character. לילו and זומי draw as
 * their own pictures. An app built as one character (`BuildConfig.ASSISTANT_LOOK`, the zumi
 * variant) shows only that one. The last known look, לילו until the first read, is kept on the
 * phone so screens draw at once, and it is refreshed in the background on each home-screen visit.
 */
object CarmenLook {

    /** Whether the organization chose the character over the orb, as last read. */
    fun isCharacter(context: Context): Boolean = stored(context).style == CHARACTER

    /** Whether the look is לילו, who wears a skin per project or the one the user picked. */
    fun isLilo(context: Context): Boolean = stored(context).style == LILO

    /** Whether the look is a still picture of its own (לילו, זומי), drawn without the orb. */
    fun isPicture(context: Context): Boolean = stored(context).style in PICTURE_STYLES

    /** The still picture of a picture look (לילו, זומי) on the large screens, or null for the others. */
    fun portraitPicture(context: Context): Int? = when (stored(context).style) {
        LILO -> R.drawable.carmen_lilo
        ZUMI -> R.drawable.carmen_zumi
        else -> null
    }

    /** The large picture on the home and call screens. */
    fun showPortrait(view: ImageView) = when (stored(view.context).style) {
        CHARACTER -> view.setImageResource(R.drawable.carmen_call)
        LILO, ZUMI -> view.setImageResource(portraitPicture(view.context) ?: R.drawable.carmen_orb_call)
        MINIME -> view.setImageDrawable(MiniMeDrawable.tile(view.context, miniMeSet(view.context)))
        else -> view.setImageResource(R.drawable.carmen_orb_call)
    }

    /**
     * The small round picture beside her name in the chat; לילו wears the skin of [project]'s
     * role ([LiloSkins]).
     */
    fun showAvatar(view: ImageView, project: ProjectRoute? = null) = when (stored(view.context).style) {
        CHARACTER -> view.setImageResource(R.drawable.carmen_character_icon)
        LILO -> view.setImageResource(LiloSkins.picture(view.context, project))
        ZUMI -> view.setImageResource(R.drawable.carmen_zumi)
        MINIME -> view.setImageDrawable(MiniMeDrawable.avatar(view.context, miniMeSet(view.context)))
        else -> view.setImageResource(R.drawable.carmen_orb_icon)
    }

    /**
     * Who the screens name, by the site's rule (`useAssistantVoice` in
     * `src/components/shared/assistantVoice.ts`): the user's own name for the assistant, else
     * the character's (לילו, זומי), else the Mini Me under its style, else Carmen. Only the Mini
     * Me may be addressed as male, by its set ([isMale]).
     */
    fun voice(context: Context): AssistantVoice {
        val look = stored(context)
        val name = when (look.style) {
            LILO -> context.getString(R.string.lilo_name)
            ZUMI -> context.getString(R.string.zumi_name)
            MINIME -> context.getString(R.string.minime_name)
            else -> context.getString(R.string.carmen_name)
        }
        return AssistantVoice(
            name = look.name ?: name,
            male = isMale(look.style) { miniMeSet(context) },
        )
    }

    /**
     * Reads the user's character and the organization's choice, and under the Mini Me style the
     * user's set, and calls [onChanged] on the main thread if any of them changed.
     */
    fun refresh(context: Context, account: AiosAccount, onChanged: () -> Unit) {
        if (isOneCharacter) return
        val app = context.applicationContext
        thread(name = "carmen-look") {
            val was = stored(app)
            val now = runCatching {
                val choice = account.personaChoice()
                val style = choice.style ?: account.carmenAvatarStyle()
                // Only the Mini Me has sets; under another style the last one read stays.
                Look(style, if (style == MINIME) account.miniMeSet() else was.set, choice.name)
            }
                .onFailure { Log.w(TAG, "Reading Carmen's look failed; keeping the last one", it) }
                .getOrNull() ?: return@thread
            if (now == was) return@thread

            prefs(app).edit {
                putString(KEY_STYLE, now.style)
                putString(KEY_SET, now.set.value)
                putString(KEY_SET_OWNER, now.set.owner)
                putString(KEY_NAME, now.name)
            }
            Handler(Looper.getMainLooper()).post(onChanged)
        }
    }

    /** Forgets the user's Mini Me set, for sign-out. The style is the organization's and stays. */
    fun forget(context: Context) {
        prefs(context.applicationContext).edit {
            remove(KEY_SET)
            remove(KEY_SET_OWNER)
            remove(KEY_NAME)
        }
    }

    /**
     * The style in a `tenant_settings` read (`[{ setting_value: { style } }]`); orbs unless it
     * is another style the app draws.
     */
    fun parseStyle(rows: JSONArray): String {
        val value = rows.optJSONObject(0)?.optJSONObject("setting_value")
        // An org whose default is a built-in with its own picture names it (`builtin`).
        PersonaChoice.styleOf(value?.optString("builtin"))?.takeIf { it in PICTURE_STYLES }?.let { return it }
        val style = value?.optString("style")
        return DRAWN_STYLES.firstOrNull { it == style } ?: ORBS
    }

    /** The look as last read: the style, a user's stored Mini Me set and their own name for it. */
    private data class Look(val style: String, val set: MiniMeSet.Stored, val name: String? = null)

    /** Whether Hebrew addresses the assistant as male: only a Mini Me in its male [set], read only for it. */
    fun isMale(style: String, set: () -> MiniMeSet): Boolean = style == MINIME && set() == MiniMeSet.MALE

    /** Whether the app was built as one character, which no pick on the web changes. */
    val isOneCharacter: Boolean get() = BuildConfig.ASSISTANT_LOOK.isNotEmpty()

    /** The style to draw: [appLook], the app's one character, else the one last read, else לילו. */
    fun shownStyle(appLook: String, stored: String?): String = appLook.ifEmpty { stored ?: LILO }

    private fun stored(context: Context): Look {
        val prefs = prefs(context)
        return Look(
            shownStyle(BuildConfig.ASSISTANT_LOOK, prefs.getString(KEY_STYLE, null)),
            MiniMeSet.Stored(prefs.getString(KEY_SET_OWNER, null), prefs.getString(KEY_SET, null)),
            prefs.getString(KEY_NAME, null),
        )
    }

    /** The signed-in user's Mini Me set as last read; the site's default set until then. */
    private fun miniMeSet(context: Context): MiniMeSet =
        stored(context).set.setFor(AiosAccount(context).choiceOwner)

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    const val ORBS = "orbs"
    const val MINIME = "minime"
    const val CHARACTER = "character"
    const val LILO = "lilo"
    const val ZUMI = "zumi"
    private val DRAWN_STYLES = listOf(ORBS, MINIME, CHARACTER)
    private val PICTURE_STYLES = setOf(LILO, ZUMI)
    private const val PREFS = "carmen_look"
    private const val KEY_STYLE = "style"
    private const val KEY_SET = "minime_set"
    private const val KEY_SET_OWNER = "minime_set_owner"
    private const val KEY_NAME = "name"
    private const val TAG = "CarmenLook"
}
