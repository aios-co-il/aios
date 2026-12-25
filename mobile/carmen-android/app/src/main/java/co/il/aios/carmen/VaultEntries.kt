package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject

/** One saved password and the name it is looked up by. */
data class VaultEntry(val name: String, val password: String) {
    /** Never the password: this text can reach a log or a crash report. */
    override fun toString(): String = "VaultEntry"
}

/** The passwords of an open vault: search, import and the form they are encrypted in. */
object VaultEntries {
    private const val NAME = "n"
    private const val PASSWORD = "p"

    /**
     * The entries whose name contains every word of [query], in any order; names that start with
     * it come first. All of them for an empty query.
     */
    fun search(entries: List<VaultEntry>, query: String): List<VaultEntry> {
        val wanted = ContactSearch.words(query)
        val sorted = entries.sortedBy { it.name.lowercase() }
        if (wanted.isEmpty()) return if (query.isBlank()) sorted else emptyList()

        return sorted
            .map { it to ContactSearch.words(it.name) }
            .filter { (_, name) -> wanted.all { word -> name.any { word in it } } }
            .sortedByDescending { (_, name) -> name.firstOrNull()?.startsWith(wanted.first()) == true }
            .map { it.first }
    }

    /**
     * [saved] with [imported] added. Only an exact repeat is dropped: a name with another password
     * stays beside the saved one, so an import never loses a password.
     */
    fun add(saved: List<VaultEntry>, imported: List<VaultEntry>): List<VaultEntry> = (saved + imported).distinct()

    fun toBytes(entries: List<VaultEntry>): ByteArray {
        val rows = JSONArray()
        entries.forEach { rows.put(JSONObject().put(NAME, it.name).put(PASSWORD, it.password)) }
        return rows.toString().toByteArray()
    }

    fun fromBytes(bytes: ByteArray): List<VaultEntry> {
        val rows = JSONArray(String(bytes))
        return List(rows.length()) { index ->
            rows.getJSONObject(index).let { VaultEntry(it.getString(NAME), it.getString(PASSWORD)) }
        }
    }
}
