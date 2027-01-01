package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Test

class VaultEntriesTest {
    private val saved = listOf("בנק לאומי", "Gmail דוא\"ל", "אתר של בנק", "gmail.com").map { VaultEntry(it, "test-$it") }

    private fun search(query: String) = VaultEntries.search(saved, query).map { it.name }

    @Test
    fun `an empty search shows everything by name`() {
        assertEquals(listOf("Gmail דוא\"ל", "gmail.com", "אתר של בנק", "בנק לאומי"), search(" "))
    }

    @Test
    fun `any part of the name matches, names that start with it first`() {
        assertEquals(listOf("בנק לאומי", "אתר של בנק"), search("בנק"))
        assertEquals(listOf("Gmail דוא\"ל", "gmail.com"), search("GMA"))
        assertEquals(listOf("בנק לאומי"), search("לאו בנק"))
    }

    @Test
    fun `a password is not searched, and an unknown name finds nothing`() {
        assertEquals(emptyList<String>(), search("test"))
        assertEquals(emptyList<String>(), search("!"))
    }

    @Test
    fun `an import adds without losing a saved password`() {
        val old = VaultEntry("בנק", "test-1")
        val new = VaultEntry("בנק", "test-2")
        assertEquals(listOf(old, new), VaultEntries.add(listOf(old), listOf(old, new)))
    }

    @Test
    fun `a user and a site are searched, notes are not`() {
        val entries = listOf(VaultEntry("בנק", "test-1", "dana", "bank.test", "קוד 4321"))

        assertEquals(entries, VaultEntries.search(entries, "dana"))
        assertEquals(entries, VaultEntries.search(entries, "בנק bank"))
        assertEquals(emptyList<VaultEntry>(), VaultEntries.search(entries, "4321"))
    }

    @Test
    fun `an older saved entry gives its place to the same row imported in full`() {
        val old = listOf(VaultEntry("site · dana", "test-1"), VaultEntry("site · dana", "test-0"), VaultEntry("בנק", "test-3"))
        val full = listOf(VaultEntry("site", "test-1", "dana", "https://site.test"), VaultEntry("בנק", "test-3"))

        val before = setOf(old[0], old[2])
        assertEquals(setOf(old[1], old[2], full[0]), VaultEntries.add(old, full, before).toSet())
    }

    @Test
    fun `an edited entry keeps its place, and a new one is added`() {
        val first = VaultEntry("a", "test-1")
        val second = VaultEntry("b", "test-2")
        val edited = first.copy(user = "dana")

        assertEquals(listOf(edited, second), VaultEntries.put(listOf(first, second), first, edited))
        assertEquals(listOf(first, second), VaultEntries.put(listOf(first), null, second))
    }

    @Test
    fun `an edit is kept when an import took its entry out meanwhile`() {
        val imported = VaultEntry("b", "test-2")
        val edited = VaultEntry("a", "test-3")

        assertEquals(listOf(imported, edited), VaultEntries.put(listOf(imported), VaultEntry("a", "test-1"), edited))
    }

    @Test
    fun `an entry without a name goes by its site, then by its user`() {
        assertEquals("בנק", VaultEntries.nameOf("בנק", "bank.test", "dana"))
        assertEquals("bank.test", VaultEntries.nameOf("", "bank.test", "dana"))
        assertEquals("dana", VaultEntries.nameOf("", "", "dana"))
        assertEquals(null, VaultEntries.nameOf("", "", ""))
    }

    @Test
    fun `every field is stored, and a vault saved before them still opens`() {
        val entries = listOf(VaultEntry("a", "test-1", "dana", "site.test", "שורה\nשנייה"), VaultEntry("b", "test-2"))

        assertEquals(entries, VaultEntries.fromBytes(VaultEntries.toBytes(entries)))
        assertEquals(listOf(VaultEntry("a", "test-1")), VaultEntries.fromBytes("""[{"n":"a","p":"test-1"}]""".toByteArray()))
    }
}
