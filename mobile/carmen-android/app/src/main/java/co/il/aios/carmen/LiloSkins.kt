package co.il.aios.carmen

import android.content.Context

/**
 * The skin לילו wears: the role skins of the לילו pack (`public/brand/minime-packs/lilo`). By
 * default each Claude project's chat shows the skin of its role, by the project's word, and a
 * project with no role of its own, and her own chat, show her main picture. A skin the user
 * picks from the chat's header ([choose]) is worn in every chat until they go back to [BY_PROJECT].
 */
object LiloSkins {
    /** The skins the header offers, in its order; [BY_PROJECT] follows each chat's project. */
    enum class Skin(val label: Int, val picture: Int?) {
        BY_PROJECT(R.string.lilo_skin_by_project, null),
        MAIN(R.string.lilo_skin_main, R.drawable.carmen_lilo),
        CTO(R.string.lilo_skin_cto, R.drawable.lilo_web_builder),
        AUTOMATOR(R.string.lilo_skin_automator, R.drawable.lilo_automator),
        MARKETING(R.string.lilo_skin_marketing, R.drawable.lilo_marketing_manager),
    }

    private val BY_WORD = mapOf(
        "cto" to R.drawable.lilo_web_builder,
        "פיתוח" to R.drawable.lilo_web_builder,
        "אוטומטור" to R.drawable.lilo_automator,
        "שיווק" to R.drawable.lilo_marketing_manager,
    )

    fun forProject(project: ProjectRoute?): Int =
        project?.let { route -> (route.aliases + route.word).firstNotNullOfOrNull { BY_WORD[it.lowercase()] } }
            ?: R.drawable.carmen_lilo

    /** The picture to show: the user's pick, else the project's skin. */
    fun picture(context: Context, project: ProjectRoute?): Int = chosen(context).picture ?: forProject(project)

    fun chosen(context: Context): Skin =
        prefs(context).getString(KEY_SKIN, null)?.let { name -> Skin.entries.firstOrNull { it.name == name } }
            ?: Skin.BY_PROJECT

    fun choose(context: Context, skin: Skin) {
        prefs(context).edit().apply {
            if (skin == Skin.BY_PROJECT) remove(KEY_SKIN) else putString(KEY_SKIN, skin.name)
        }.apply()
    }

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private const val PREFS = "carmen_lilo_skin"
    private const val KEY_SKIN = "skin"
}
