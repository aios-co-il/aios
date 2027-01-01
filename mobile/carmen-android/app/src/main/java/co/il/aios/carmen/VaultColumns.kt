package co.il.aios.carmen

/** What a column of an imported file can hold. */
enum class VaultField { NAME, USER, PASSWORD, SITE, NOTES }

/**
 * Where each part of a row is, found by the titles in the file's first row, in Hebrew or English and
 * in any order; -1 for a part the file does not have. A site or a user that also serves as the name
 * keeps its own place. [oldName]: see [VaultImported.savedBefore].
 */
class VaultColumns private constructor(
    val name: Int,
    val password: Int,
    val user: Int = -1,
    val site: Int = -1,
    val notes: Int = -1,
    val oldName: List<Int> = listOf(name),
    /** The first row held the titles, so it is no password. */
    val titled: Boolean = false,
    /** A title other than the password's is one we know. */
    val clear: Boolean = true,
) {
    /** The title each field was read from, and the titles of columns that were left out. */
    fun matches(titles: List<String>): VaultMatches {
        if (!titled) return VaultMatches(emptyMap(), emptyList())

        val places = mapOf(
            VaultField.NAME to name,
            VaultField.USER to user,
            VaultField.PASSWORD to password,
            VaultField.SITE to site,
            VaultField.NOTES to notes,
        ).filterValues { it >= 0 }
        val leftOut = titles.filterIndexed { index, title -> title.isNotBlank() && index !in places.values }
        return VaultMatches(places.mapValues { titles[it.value].trim() }, leftOut.map(String::trim))
    }

    companion object {
        private val PASSWORD_TITLES = setOf(
            "password", "pass", "passwd", "pwd", "login password",
            "סיסמה", "ססמה", "סיסמא", "ססמא", "הסיסמה", "הססמה", "הסיסמא", "הססמא",
        )
        private val NAME_TITLES = setOf(
            "name", "title", "site", "website", "url", "service", "account", "client", "customer",
            "שם", "אתר", "שירות", "חשבון", "לקוח", "שם האתר", "שם השירות", "שם הלקוח",
        )

        /** Apart from [NAME_TITLES], which older versions knew ([VaultImported.savedBefore]). */
        private val NEWER_NAME_TITLES = setOf(
            "password name", "site name", "service name", "account name",
            "שם הסיסמה", "שם הססמה", "שם הסיסמא", "שם הססמא", "שם סיסמה", "שם ססמה", "שם סיסמא", "שם ססמא",
        )
        private val SITE_TITLES = setOf(
            "site", "website", "url", "uri", "login uri", "link", "web site", "address", "site address", "website address",
            "אתר", "כתובת", "כתובת אתר", "כתובת האתר", "קישור", "לינק",
        )
        private val NOTES_TITLES = setOf("note", "notes", "comment", "comments", "extra", "הערה", "הערות")
        private val USER_TITLES = setOf(
            "username", "user", "login", "email", "user name", "login username", "e mail", "email address", "user id",
            "שם משתמש", "שם המשתמש", "משתמש", "יוזר", "אימייל", "מייל", "כתובת מייל", "כתובת אימייל",
        )

        /** Words that say what a longer title means ("סיסמה לאתר", "Website link"). */
        private val PASSWORD_WORDS = PASSWORD_TITLES.filterNot { " " in it }.toSet()
        private val USER_WORDS = USER_TITLES.filterNot { " " in it }.toSet()
        private val NOTES_WORDS = NOTES_TITLES
        private val SITE_WORDS = setOf("site", "website", "url", "uri", "link", "אתר", "האתר", "לאתר", "קישור", "לינק")
        private val NAME_WORDS = setOf("name", "title", "שם")

        private val IN_BRACKETS = Regex("""\([^)]*\)""")
        private val SIGNS = Regex("""[\s_:*./\-]+""")

        /** Whether [row] titles a password column. */
        fun hasPasswordTitle(row: List<String>): Boolean = find(row).titled

        /** The columns of a file whose first row is [firstRow]. Without titles: a name and then a password. */
        fun find(firstRow: List<String>): VaultColumns {
            val titles = firstRow.map(::plain)
            val taken = mutableSetOf<Int>()

            fun exact(known: Set<String>) = titles.indices.firstOrNull { it !in taken && titles[it] in known } ?: -1
            fun byWord(words: Set<String>, unless: Set<String> = emptySet()) = titles.indices.firstOrNull { index ->
                val title = titles[index].split(" ")
                index !in taken && title.any { it in words } && title.none { it in unless }
            } ?: -1
            fun take(column: Int) = column.also { if (it >= 0) taken.add(it) }

            val namesKnown = NAME_TITLES + NEWER_NAME_TITLES
            val known = namesKnown + SITE_TITLES + USER_TITLES
            val clear = titles.any { it in known }

            var password = take(exact(PASSWORD_TITLES))
            // A sentence with the word in it can be a real first row, so another title has to back it.
            if (password < 0 && clear) password = take(byWord(PASSWORD_WORDS, unless = NAME_WORDS))
            if (password < 0) return VaultColumns(name = 0, password = 1)

            // The titles we know by heart come first, so a word inside a longer one never takes their place.
            var user = take(exact(USER_TITLES))
            var notes = take(exact(NOTES_TITLES))
            var site = take(exact(SITE_TITLES))
            var name = take(exact(namesKnown - SITE_TITLES))
            if (user < 0) user = take(byWord(USER_WORDS))
            if (notes < 0) notes = take(byWord(NOTES_WORDS))
            if (site < 0) site = take(byWord(SITE_WORDS, unless = NAME_WORDS))
            if (name < 0) name = take(byWord(NAME_WORDS))

            // A site names the entry only in a file with no better name, and notes never do: names
            // are shown and searched.
            fun other(without: Set<String>) =
                titles.indices.firstOrNull { it != password && it != user && titles[it] !in without } ?: -1
            val named = listOf(name, site, other(without = NOTES_TITLES), user).firstOrNull { it >= 0 } ?: -1
            val oldName = listOf(titles.indexOfFirst { it in NAME_TITLES }, other(without = emptySet()), user)
                .firstOrNull { it >= 0 } ?: -1
            return VaultColumns(named, password, user, site, notes, listOf(oldName, user).distinct(), titled = true, clear = clear)
        }

        /** "login_uri" and "כתובת אתר (לא חובה)" as the titles above are written. */
        private fun plain(title: String): String =
            title.lowercase().replace(IN_BRACKETS, " ").replace(SIGNS, " ").trim()
    }
}

/** Which title each field was read from, empty for a file without titles, and the titles [leftOut]. */
class VaultMatches(val fields: Map<VaultField, String>, val leftOut: List<String>)
