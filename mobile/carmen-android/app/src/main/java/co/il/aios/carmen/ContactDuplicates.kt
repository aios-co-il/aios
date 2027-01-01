package co.il.aios.carmen

/** One contact as the phone shows it, with the ids of the saved entries it is made of ([rawIds]). */
data class SavedContact(
    val id: Long,
    val lookupKey: String,
    val name: String,
    val numbers: List<String>,
    val emails: List<String>,
    val rawIds: List<Long>,
)

/** Contacts that may be one person. [sure]: they share a number or an address, and their names agree. */
data class ContactGroup(val contacts: List<SavedContact>, val sure: Boolean)

/** Finds contacts saved more than once. */
object ContactDuplicates {
    // Shorter ones (*2700, 100) are services that many contacts share.
    private const val MIN_NUMBER_DIGITS = 7

    /**
     * The sure groups, then the ones only the user can judge: one number under different names (a
     * home phone, an office), or one name with nothing else in common. A contact in a sure group
     * is not offered again; once its group is merged, the next search compares the merged one.
     */
    fun find(contacts: List<SavedContact>): List<ContactGroup> {
        val shared = buckets(contacts) { contact ->
            contact.numbers.filter { number -> number.count(Char::isDigit) >= MIN_NUMBER_DIGITS }.map(ContactSearch::numberKey) +
                contact.emails.map { it.trim().lowercase() }.filter { it.isNotEmpty() }
        }
        val linked = joined(shared.flatMap { bucket -> pairs(bucket).filter { (a, b) -> namesAgree(a, b) } })
        val (sure, mixed) = linked.partition { group -> pairs(group).all { (a, b) -> namesAgree(a, b) } }
        val taken = sure.flatten().toSet()
        val sameName = buckets(contacts) { contact -> listOfNotNull(nameWords(contact).sorted().joinToString(" ").ifEmpty { null }) }
        val unsure = (mixed + shared + sameName)
            .map { group -> group.filterNot { it in taken } }
            .filter { it.size > 1 }
            .distinctBy { group -> group.map { it.id }.toSet() }
        return sure.map { ContactGroup(it, sure = true) } + unsure.map { ContactGroup(it, sure = false) }
    }

    /** The contacts under each key that more than one of them has. */
    private fun buckets(contacts: List<SavedContact>, keys: (SavedContact) -> List<String>): List<List<SavedContact>> {
        val found = LinkedHashMap<String, MutableList<SavedContact>>()
        contacts.forEach { contact -> keys(contact).distinct().forEach { found.getOrPut(it) { mutableListOf() } += contact } }
        return found.values.filter { it.size > 1 }
    }

    /** "דני", "דני כהן" and a contact without a name agree; "דני כהן" and "רחל כהן" do not. */
    private fun namesAgree(a: SavedContact, b: SavedContact): Boolean {
        val first = nameWords(a).toSet()
        val second = nameWords(b).toSet()
        return first.containsAll(second) || second.containsAll(first)
    }

    /** A name without letters is the number itself, shown because no name was saved. */
    private fun nameWords(contact: SavedContact): List<String> =
        if (contact.name.any { it.isLetter() } && '@' !in contact.name) ContactSearch.words(contact.name) else emptyList()

    private fun pairs(group: List<SavedContact>): List<Pair<SavedContact, SavedContact>> =
        group.indices.flatMap { i -> (i + 1 until group.size).map { j -> group[i] to group[j] } }

    /** The groups that [links] connect, directly or through others. */
    private fun joined(links: List<Pair<SavedContact, SavedContact>>): List<List<SavedContact>> {
        val groupOf = LinkedHashMap<SavedContact, MutableList<SavedContact>>()
        links.forEach { (a, b) ->
            val first = groupOf.getOrPut(a) { mutableListOf(a) }
            val second = groupOf.getOrPut(b) { mutableListOf(b) }
            if (first !== second) {
                first += second
                second.forEach { groupOf[it] = first }
            }
        }
        // By identity: two groups are never equal, and comparing lists of contacts would be slow.
        return groupOf.values.distinctBy { System.identityHashCode(it) }
    }
}
