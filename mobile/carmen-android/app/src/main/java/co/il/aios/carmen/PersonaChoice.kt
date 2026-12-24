package co.il.aios.carmen

import org.json.JSONArray

/**
 * The character a user picked in an organization (`carmen_persona_choices`), as the look the app
 * draws: the built-ins by their key, the site's `BUILTIN_PERSONAS` (lilo, zumi, carmen, minime,
 * aios), and the user's own name for it. A created character, or no pick, leaves [style] null so
 * the organization's style applies.
 */
data class PersonaChoice(val style: String?, val name: String?) {
    companion object {
        /** The REST query for [userId]'s pick in [tenantId]. */
        fun query(tenantId: String, userId: String): String =
            "carmen_persona_choices?tenant_id=eq.$tenantId&user_id=eq.$userId&select=persona_key,custom_display_name"

        /** The pick in a read of [query] (a JSON array of at most one row). */
        fun parse(rows: JSONArray): PersonaChoice {
            val row = rows.optJSONObject(0)
            val name = row?.takeUnless { it.isNull("custom_display_name") }
                ?.optString("custom_display_name")?.trim()?.takeIf { it.isNotEmpty() }
            return PersonaChoice(styleOf(row?.optString("persona_key")), name)
        }

        /** The look of a built-in character's key, or null for anything else. */
        fun styleOf(key: String?): String? = when (key) {
            "lilo" -> CarmenLook.LILO
            "zumi" -> CarmenLook.ZUMI
            "carmen" -> CarmenLook.CHARACTER
            "minime" -> CarmenLook.MINIME
            "aios" -> CarmenLook.ORBS
            else -> null
        }
    }
}
