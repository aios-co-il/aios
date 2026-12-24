package co.il.aios.carmen

/**
 * The skin לילו wears in each Claude project's chat, by the project's word: the role skins of
 * the לילו pack (`public/brand/minime-packs/lilo`). A project with no role of its own, and her
 * own chat, show her marketing-manager picture.
 */
object LiloSkins {
    private val BY_WORD = mapOf(
        "cto" to R.drawable.lilo_web_builder,
        "פיתוח" to R.drawable.lilo_web_builder,
        "אוטומטור" to R.drawable.lilo_automator,
        "שיווק" to R.drawable.lilo_marketing_manager,
    )

    fun forProject(project: ProjectRoute?): Int =
        project?.let { route -> (route.aliases + route.word).firstNotNullOfOrNull { BY_WORD[it.lowercase()] } }
            ?: R.drawable.carmen_lilo
}
