package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ContactDuplicatesTest {
    private var nextId = 0L

    private fun contact(name: String, vararg numbers: String, email: String? = null): SavedContact {
        nextId++
        return SavedContact(nextId, "key$nextId", name, numbers.toList(), listOfNotNull(email), listOf(nextId * 10))
    }

    private fun groups(vararg contacts: SavedContact): List<Pair<Set<Long>, Boolean>> =
        ContactDuplicates.find(contacts.toList()).map { group -> group.contacts.map { it.id }.toSet() to group.sure }

    @Test
    fun `one person saved twice is sure, however the number is written`() {
        val found = groups(contact("דני כהן", "052-000 0001"), contact("דני", "+972 52 000 0001"), contact("רות", "0520000002"))
        assertEquals(listOf(setOf(1L, 2L) to true), found)
    }

    @Test
    fun `a shared address counts like a number, and a nameless entry joins`() {
        assertEquals(
            listOf(setOf(1L, 2L) to true),
            groups(contact("Dana Levi", email = "Dana@example.com"), contact("dana@example.com", email = "dana@example.com")),
        )
    }

    @Test
    fun `a family on one phone is never sure`() {
        assertEquals(listOf(setOf(1L, 2L) to false), groups(contact("דני כהן", "031234567"), contact("רחל כהן", "031234567")))
    }

    @Test
    fun `an entry that fits two people makes none of them sure`() {
        val found = groups(contact("כהן", "031234567"), contact("דני כהן", "031234567"), contact("רחל כהן", "031234567"))
        assertEquals(listOf(setOf(1L, 2L, 3L) to false), found)
    }

    @Test
    fun `one name with different numbers is for the user to judge`() {
        assertEquals(listOf(setOf(1L, 2L) to false), groups(contact("משה לוי", "0520000001"), contact("לוי משה", "0520000002")))
    }

    @Test
    fun `short service numbers and different people are no duplicates`() {
        assertTrue(groups(contact("בנק", "*2700"), contact("ביטוח", "*2700"), contact("דנה", "0520000001"), contact("דני", "0520000002")).isEmpty())
    }

    @Test
    fun `a contact in a sure group is not offered again`() {
        val found = groups(contact("דני כהן", "0520000001"), contact("דני כהן", "0520000001"), contact("דני כהן", "0520000003"))
        assertEquals(listOf(setOf(1L, 2L) to true), found)
    }
}
