package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject

/** One saved password, the name it is looked up by, and what else the user keeps beside it; empty when unknown. */
data class VaultEntry(
    val name: String,
    val password: String,
    val user: String = "",
    val site: String = "",
    val notes: String = "",
) {
    /** Never what is saved: this text can reach a log or a crash report. */
    override fun toString(): String = "VaultEntry"
}

/** The passwords of an open vault: search, import and the form they are encrypted in. */
object VaultEntries {
    private const val NAME = "n"
    private const val PASSWORD = "p"
    private const val USER = "u"
    private const val SITE = "s"
    private const val NOTES = "t"

    /** Between the name and the user in the name of an entry saved before [VaultEntry.user] existed. */
    private const val OLD_NAME_SEPARATOR = " · "

    /**
     * The entries whose name, user and site contain every word of [query], in any order; names that
     * start with it come first. All of them for an empty query. Notes can hold a secret, so like
     * the password they are not searched.
     */
    fun search(entries: List<VaultEntry>, query: String): List<VaultEntry> {
        val wanted = ContactSearch.words(query)
        val sorted = entries.sortedBy { it.name.lowercase() }
        if (wanted.isEmpty()) return if (query.isBlank()) sorted else emptyList()

        return sorted
            .map { it to ContactSearch.words(it.name) }
            .filter { (entry, name) ->
                val searched = name + ContactSearch.words(entry.user) + ContactSearch.words(entry.site)
                wanted.all { word -> searched.any { word in it } }
            }
            .sortedByDescending { (_, name) -> name.firstOrNull()?.startsWith(wanted.first()) == true }
            .map { it.first }
    }

    /**
     * [saved] with [imported] added. Only an exact repeat is dropped: a name with another password
     * stays beside the saved one, so an import never loses a password. An entry saved from the same
     * row before users and sites were kept gives its place to the fuller one.
     */
    fun add(saved: List<VaultEntry>, imported: List<VaultEntry>): List<VaultEntry> {
        val asSavedBefore = imported.map { VaultEntry(oldName(it), it.password) }.toSet()
        val kept = saved.filterNot { it in asSavedBefore && it !in imported }
        return (kept + imported).distinct()
    }

    private fun oldName(entry: VaultEntry): String =
        listOf(entry.name, entry.user).distinct().filter(String::isNotEmpty).joinToString(OLD_NAME_SEPARATOR)

    /** [saved] with [old] replaced by [edited], or with [edited] added when there is no [old]. */
    fun put(saved: List<VaultEntry>, old: VaultEntry?, edited: VaultEntry): List<VaultEntry> =
        (if (old == null) saved + edited else saved.map { if (it == old) edited else it }).distinct()

    fun toBytes(entries: List<VaultEntry>): ByteArray {
        val rows = JSONArray()
        entries.forEach { entry ->
            val row = JSONObject().put(NAME, entry.name).put(PASSWORD, entry.password)
            mapOf(USER to entry.user, SITE to entry.site, NOTES to entry.notes)
                .filterValues(String::isNotEmpty)
                .forEach { (key, value) -> row.put(key, value) }
            rows.put(row)
        }
        return rows.toString().toByteArray()
    }

    fun fromBytes(bytes: ByteArray): List<VaultEntry> {
        val rows = JSONArray(String(bytes))
        return List(rows.length()) { index ->
            rows.getJSONObject(index).let {
                // A row saved before these were kept has only a name and a password.
                VaultEntry(it.getString(NAME), it.getString(PASSWORD), it.optString(USER), it.optString(SITE), it.optString(NOTES))
            }
        }
    }
}
